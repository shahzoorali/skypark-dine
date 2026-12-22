'use client';

import { useEffect, useRef, useState } from 'react';
import { post, Switch, useAction } from './client';
import { Card, Notice } from './ui';

export function DebugSwitch({ on, until }: { on: boolean; until?: string }) {
  const { busy, run } = useAction();
  return (
    <Card>
      <div className="a-setting">
        <div><h2>Debug mode</h2><p className="a-note" style={{ marginTop: 4 }}>{on ? `PetPooja and Razorpay traffic is logged in detail, with secrets hidden and phone numbers shortened. Switches off by itself ${until}.` : 'Switch on to read the log here, with PetPooja and Razorpay traffic in detail. It switches off by itself after 24 hours.'}</p></div>
        <Switch on={on} label="Debug mode" disabled={busy} onChange={() => run(() => post('/api/owner/debug', { on: !on }), on ? 'Debug mode is off.' : 'Debug mode is on for 24 hours.')} />
      </div>
    </Card>
  );
}

interface Line { at: number; text: string; id: string }
const FILTERS = [['all', 'Everything'], ['errors', 'Errors'], ['debug', 'Debug detail'], ['petpooja', 'PetPooja'], ['payments', 'Payments'], ['waiter', 'AI waiter']] as const;
const time = (ms: number) => new Date(ms).toLocaleTimeString('en-IN', { hour12: false, timeZone: 'Asia/Kolkata' });
const kind = (t: string) => (/error|exception|accessdenied|failed/i.test(t) ? 'is-bad' : t.includes('[debug:') ? 'is-debug' : undefined);

/** Live tail of the server log, every 5 s. */
export function LogViewer() {
  const [filter, setFilter] = useState('all');
  const [typed, setTyped] = useState('');
  const [q, setQ] = useState('');
  const [minutes, setMinutes] = useState(15);
  const [live, setLive] = useState(true);
  const [lines, setLines] = useState<Line[]>();
  const [error, setError] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  useEffect(() => {
    // Each choice of filter gets its own run; answers for an older choice are dropped.
    let on = true, last = 0, reading = false;
    const load = async (first: boolean) => {
      if (reading) return;
      reading = true;
      const p = new URLSearchParams({ minutes: String(minutes), filter, q });
      // Read the last 10 s again: AWS can deliver lines late.
      if (!first && last) p.set('after', String(last - 10_000));
      try {
        const r = await fetch(`/api/owner/logs?${p}`, { cache: 'no-store' });
        const j = await r.json().catch(() => ({}));
        if (!on) return;
        if (!r.ok) { setError(j.error ?? 'The log didn’t load.'); return; }
        const got: Line[] = j.lines ?? [];
        last = Math.max(last, got.at(-1)?.at ?? 0);
        setError('');
        setLines(prev => {
          if (first || !prev) return got;
          const have = new Set(prev.map(l => l.id)), fresh = got.filter(l => !have.has(l.id));
          return fresh.length ? [...prev, ...fresh].sort((a, b) => a.at - b.at).slice(-1000) : prev;
        });
      } catch { if (on) setError('No connection. Trying again.'); }
      finally { reading = false; }
    };
    void load(true);
    const t = live ? setInterval(() => { if (!document.hidden) void load(!last); }, 5000) : undefined;
    return () => { on = false; clearInterval(t); };
  }, [filter, q, minutes, live]);

  useEffect(() => { const el = box.current; if (el && stick.current) el.scrollTop = el.scrollHeight; }, [lines]);

  return (
    <Card>
      <div className="a-form">
        <form className="a-tools" onSubmit={e => { e.preventDefault(); setLines(undefined); setQ(typed.trim()); }}>
          <select className="a-in" style={{ width: 'auto' }} value={filter} disabled={Boolean(q)} aria-label="Show" onChange={e => { setLines(undefined); setFilter(e.target.value); }}>{FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <select className="a-in" style={{ width: 'auto' }} value={minutes} aria-label="Since" onChange={e => { setLines(undefined); setMinutes(Number(e.target.value)); }}>{[5, 15, 60, 180].map(m => <option key={m} value={m}>Last {m < 60 ? `${m} min` : `${m / 60} h`}</option>)}</select>
          <input className="a-in" style={{ flex: '1 1 180px', width: 'auto' }} type="search" value={typed} placeholder="Search text, then Enter" aria-label="Search the log" onChange={e => { setTyped(e.target.value); if (!e.target.value) setQ(''); }} />
          <span className="a-row">Live <Switch on={live} label="Live" onChange={() => setLive(!live)} /></span>
        </form>
        {q ? <p className="a-note">A search looks through everything, whatever the filter.</p> : null}
        {error ? <Notice tone="bad">{error}</Notice> : null}
        <div className="a-logs" ref={box} tabIndex={0} aria-label="Log lines" onScroll={e => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; }}>
          {lines?.length ? lines.map(l => <div key={l.id} className={kind(l.text)}><time>{time(l.at)}</time> {l.text}</div>) : <div>{lines ? 'Nothing logged in this time.' : error ? '' : 'Reading the log…'}</div>}
        </div>
      </div>
    </Card>
  );
}
