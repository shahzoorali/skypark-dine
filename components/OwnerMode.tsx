'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Mode = 'off' | 'mock' | 'live';

const INFO: Record<Mode, { label: string; text: string }> = {
  off: { label: 'Off', text: 'Menu only. Guests can browse but cannot order or pay in the app. Open tables stop too.' },
  mock: { label: 'Test', text: 'The whole flow works but nothing reaches the kitchen. Payments use the Razorpay test keys (or are simulated).' },
  live: { label: 'Live', text: 'Orders print in the kitchen through PetPooja, and guests pay real money with the live Razorpay keys.' },
};

export function ModeSwitch({ current, canSave, blockers, openTables }: {
  current: Mode; canSave: boolean; blockers: string[]; openTables: { mock: number; live: number };
}) {
  const router = useRouter();
  const [pick, setPick] = useState<Mode>(current);
  const [confirm, setConfirm] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const liveBlocked = pick === 'live' && blockers.length > 0;
  const ready = pick !== current && !liveBlocked && (pick !== 'live' || confirm === 'LIVE');

  const save = async () => {
    setBusy(true); setMsg('');
    try {
      const r = await fetch('/api/owner/mode', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: pick, confirm }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error ?? 'Something went wrong.');
      setMsg(data.changed ? `Switched: ${data.changed}. Every server follows within about 15 seconds.` : 'Nothing changed.');
      setConfirm('');
      router.refresh();
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  };

  return (
    <>
      <section className="owner__card">
        <h2 className="owner__h2">Now: <span className={`owner__mode owner__mode--${current}`}>{INFO[current].label}</span></h2>
        <p className="owner__fine">{INFO[current].text}</p>
        <p className="owner__fine">Open tables: {openTables.mock} test, {openTables.live} live. A table keeps the mode it opened in until it closes, so switching never turns a test bill into a real one (or the reverse).</p>
      </section>

      <section className="owner__card">
        <h2 className="owner__h2">Switch</h2>
        {canSave ? (
          <>
            <div className="ochat__row" role="radiogroup" aria-label="Ordering mode">
              {(Object.keys(INFO) as Mode[]).map(m => (
                <button key={m} role="radio" aria-checked={pick === m} className={`owner__btn${pick === m ? ' owner__btn--ok' : ''}`} onClick={() => { setPick(m); setMsg(''); }}>
                  {INFO[m].label}{m === current ? ' (now)' : ''}
                </button>
              ))}
            </div>
            {pick !== current ? <p className="owner__fine">{INFO[pick].text}</p> : null}
            {pick === 'live' && blockers.length ? (
              <div className="order__error">Live mode can&apos;t be switched on yet:<ul>{blockers.map(b => <li key={b}>{b}</li>)}</ul>Set these in Amplify and redeploy.</div>
            ) : null}
            {pick === 'live' && !blockers.length && current !== 'live' ? (
              <label className="owner__fine" style={{ display: 'grid', gap: 6, marginTop: 8 }}>
                Real orders and real payments start at once. Type <strong>LIVE</strong> to confirm.
                <input className="oguest__input" value={confirm} onChange={e => setConfirm(e.target.value.trim())} autoComplete="off" aria-label="Type LIVE to confirm" />
              </label>
            ) : null}
            <div className="ochat__row" style={{ marginTop: 12 }}>
              <button className={`owner__btn owner__btn--ok`} disabled={busy || !ready} onClick={save}>
                {busy ? 'Switching…' : pick === current ? 'Pick a mode' : `Switch to ${INFO[pick].label}`}
              </button>
            </div>
          </>
        ) : <p className="owner__fine">Only owners can switch the ordering mode.</p>}
        {msg ? <p className="owner__fine">{msg}</p> : null}
      </section>
    </>
  );
}
