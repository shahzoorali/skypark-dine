'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

async function send(body: unknown) {
  const r = await fetch('/api/owner/guests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? 'Something went wrong.');
  return data;
}

/** Masked phone with a Show button; revealing is logged. */
export function PhoneReveal({ id, masked }: { id: string; masked: string }) {
  const [phone, setPhone] = useState<string>();
  const [error, setError] = useState('');
  return (
    <span className="ochat__row">
      <span>{phone ?? masked}</span>
      {phone ? null : (
        <button type="button" className="owner__link" onClick={async () => {
          try { setPhone((await send({ action: 'reveal', id })).phone); } catch (e) { setError((e as Error).message); }
        }}>Show</button>
      )}
      {phone ? <span className="owner__muted">(logged)</span> : null}
      {error ? <span className="order__error">{error}</span> : null}
    </span>
  );
}

export function LoyaltyAdjust({ id, rewards }: { id: string; rewards: number }) {
  const router = useRouter();
  const [rupees, setRupees] = useState('');
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (body: Record<string, unknown>, done: string) => {
    setBusy(true); setMsg('');
    try { await send({ id, reason, ...body }); setMsg(done); setRupees(''); setReason(''); router.refresh(); } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  };
  return (
    <div className="ochat__notes">
      <input className="oguest__input" value={reason} onChange={e => setReason(e.target.value)} maxLength={160}
        placeholder="Reason (required) — e.g. paid at the counter, bill #1234" aria-label="Reason" />
      <div className="ochat__row">
        <input className="oguest__input oguest__input--short" inputMode="numeric" value={rupees} onChange={e => setRupees(e.target.value.replace(/[^\d-]/g, ''))}
          placeholder="₹ e.g. 1200 or -500" aria-label="Spend in rupees" />
        <button className="owner__btn owner__btn--ok" disabled={busy || !rupees || reason.trim().length < 3}
          onClick={() => run({ action: 'spend', rupees: Number(rupees) }, 'Spend updated.')}>Add / remove spend</button>
      </div>
      <div className="ochat__row">
        <button className="owner__btn" disabled={busy || reason.trim().length < 3} onClick={() => run({ action: 'reward', change: 1 }, 'Reward added.')}>+ Give a reward</button>
        <button className="owner__btn" disabled={busy || rewards < 1 || reason.trim().length < 3} onClick={() => run({ action: 'reward', change: -1 }, 'Reward removed.')}>− Remove a reward</button>
      </div>
      {msg ? <p className="owner__fine">{msg}</p> : null}
    </div>
  );
}

export function ForgetGuest({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  if (!open) return <button className="owner__btn oguest__danger" onClick={() => setOpen(true)}>Forget this guest…</button>;
  return (
    <div className="ochat__notes">
      <p className="owner__fine">This deletes <strong>{name}</strong>&apos;s profile, loyalty card, Google link and AI chats. It can&apos;t be undone. Type FORGET to confirm.</p>
      <input className="oguest__input" value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason (optional) — e.g. guest asked by email" maxLength={160} />
      <div className="ochat__row">
        <input className="oguest__input oguest__input--short" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="FORGET" aria-label="Type FORGET" />
        <button className="owner__btn oguest__danger" disabled={confirm !== 'FORGET'} onClick={async () => {
          try { await send({ action: 'forget', id, confirm, reason }); router.replace('/owner/guests'); router.refresh(); } catch (e) { setError((e as Error).message); }
        }}>Forget forever</button>
        <button className="owner__btn" onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {error ? <p className="order__error">{error}</p> : null}
    </div>
  );
}
