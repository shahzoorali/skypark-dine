'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

interface Line { at: number; text: string; id: string }
const FILTERS = [['all', 'Everything'], ['errors', 'Errors'], ['debug', 'Debug detail'], ['petpooja', 'PetPooja'], ['payments', 'Payments'], ['waiter', 'AI waiter']] as const;
const time = (ms: number) => new Date(ms).toLocaleTimeString('en-IN', { hour12: false, timeZone: 'Asia/Kolkata' });

/** Debug switch plus a live tail of the server log (every 5 s while on). */
export function LogViewer({ until: initial }: { until: string | null }) {
  const [until, setUntil] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<string>('all');
  const [q, setQ] = useState('');
  const [minutes, setMinutes] = useState(15);
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState('');
  const [live, setLive] = useState(true);
  const last = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  const on = Boolean(until && Date.parse(until) > Date.now());

  const toggle = async () => {
    setBusy(true); setError('');
    const r = await fetch('/api/owner/debug', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on: !on }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setError(j.error || 'Could not switch.'); return; }
    setUntil(j.until); setLines([]); last.current = 0;
  };

  const load = useCallback(async (fresh: boolean) => {
    const p = new URLSearchParams({ minutes: String(minutes), filter, q });
    if (!fresh && last.current) p.set('after', String(last.current));
    const r = await fetch(`/api/owner/logs?${p}`, { cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setError(j.error || `HTTP ${r.status}`); return; }
    setError('');
    const got: Line[] = j.lines ?? [];
    if (got.length) last.current = got[got.length - 1].at;
    setLines(prev => {
      const all = fresh ? got : [...prev, ...got.filter(g => !prev.some(p2 => p2.id === g.id))];
      return all.slice(-1000);
    });
  }, [minutes, filter, q]);

  useEffect(() => {
    if (!on) return;
    last.current = 0;
    load(true);
    if (!live) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(false); }, 5000);
    return () => clearInterval(t);
  }, [on, live, load]);

  useEffect(() => {
    const el = box.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [lines]);

  return (
    <>
      <section className="owner__card">
        <h2 className="owner__h2">Debug mode <span className={`owner__mode owner__mode--${on ? 'live' : 'off'}`}>{on ? 'On' : 'Off'}</span></h2>
        <p className="owner__fine">
          {on
            ? `Extra detail (PetPooja and Razorpay requests and replies, secrets hidden, phone numbers shortened) is being logged. Switches itself off at ${new Date(until!).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}.`
            : 'Switch on to read the server log here and log PetPooja and Razorpay traffic in detail. It switches itself off after 24 hours.'}
        </p>
        <button className="owner__btn" onClick={toggle} disabled={busy}>{on ? 'Switch debug off' : 'Switch debug on'}</button>
        {error ? <p className="order__error">{error}</p> : null}
      </section>

      {on ? (
        <section className="owner__card logs">
          <div className="logs__bar">
            <select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Show">
              {FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <select value={minutes} onChange={e => setMinutes(Number(e.target.value))} aria-label="Since">
              {[5, 15, 60, 180].map(m => <option key={m} value={m}>Last {m < 60 ? `${m} min` : `${m / 60} h`}</option>)}
            </select>
            <input type="search" placeholder="Search text…" defaultValue={q} onKeyDown={e => { if (e.key === 'Enter') setQ((e.target as HTMLInputElement).value); }} onBlur={e => setQ(e.target.value)} />
            <label className="logs__live"><input type="checkbox" checked={live} onChange={e => setLive(e.target.checked)} /> Live</label>
            <button className="owner__btn" onClick={() => load(true)}>Reload</button>
          </div>
          <div className="logs__box" ref={box} onScroll={e => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; }}>
            {lines.length ? lines.map(l => (
              <div key={l.id} className={`logs__line${/error|exception|accessdenied|failed/i.test(l.text) ? ' logs__line--bad' : l.text.includes('[debug:') ? ' logs__line--debug' : ''}`}>
                <time>{time(l.at)}</time> <span>{l.text}</span>
              </div>
            )) : <p className="owner__fine">Nothing logged in this window yet.</p>}
          </div>
          <p className="owner__fine">{lines.length} lines · newest at the bottom · IST · up to 500 per read</p>
        </section>
      ) : null}
    </>
  );
}
