'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useGuest } from '@/components/Guest';
import { tableCode } from '@/components/Ordering';
import type { LiveConfig } from '@/lib/live';
import { listen } from '@/lib/liveSocket';

interface Message { id: string; at: string; name: string; text: string; table: string }
interface Wall { closed: boolean; messages: Message[]; live?: LiveConfig }

/** Live messages from guests (lib/shoutouts.ts). Listens only while it is on screen. */
export function ShoutoutWall({ table }: { table?: string }) {
  const { account } = useGuest();
  const [wall, setWall] = useState<Wall>();
  const [now, setNow] = useState(0);
  const [near, setNear] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const box = useRef<HTMLElement>(null);
  const reads = useRef(0);

  const show = useCallback((next: Wall) => { setWall(next); setNow(Date.now()); }, []);
  const read = useCallback(async () => {
    const mine = ++reads.current;
    try {
      const res = await fetch('/api/shoutouts', { cache: 'no-store' });
      if (res.ok && mine === reads.current) show(await res.json() as Wall);
    } catch { /* offline: the next read catches up */ }
  }, [show]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let seen = false;
    const update = () => setNear(seen && !document.hidden);
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; update(); }, { rootMargin: '300px' });
    io.observe(el);
    document.addEventListener('visibilitychange', update);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', update); };
  }, []);

  const live = wall?.live;
  const channel = live?.channel;
  // Re-reads now and then too, for old messages dropping off and times moving on.
  useEffect(() => {
    if (!near) return;
    const first = setTimeout(read, 0);
    const timer = setInterval(read, channel ? 60_000 : 10_000);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [near, channel, read]);
  useEffect(() => {
    if (!near || !live) return;
    return listen(live, () => void read());
    // `live` is a new object on every read; the channel says whether it changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near, channel, read]);

  const post = () => fetch('/api/shoutouts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, table, k: table ? tableCode(table) : undefined }),
  });

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      let res = await post();
      let data = await res.json() as Wall & { error?: string; code?: string };
      if (data.code === 'LOCATION') {
        if (!(await atCafe())) { setError('Shoutouts are for guests at Skypark. Allow location for this site and try again.'); return; }
        res = await post();
        data = await res.json();
      }
      if (!res.ok) { setError(data.error ?? 'Not sent. Please try again.'); return; }
      reads.current++; // an older read must not replace this
      show(data);
      setText('');
    } catch {
      setError('No connection. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  // Empty but still there, so an open page notices when the wall opens again.
  if (wall?.closed) return <section ref={box} aria-hidden="true" />;
  return (
    <section ref={box} className="home__section" aria-labelledby="shout-title">
      <div className="home__section-head">
        <h2 id="shout-title" className="home__h2">Shoutouts</h2>
        <span className="community__tag"><span className="live-dot" /> Live</span>
      </div>
      <div className="shout">
        <ol className="shout__list" aria-live="polite">
          {!wall ? <li className="shout__empty">Loading…</li> : null}
          {wall && !wall.messages.length ? <li className="shout__empty">Quiet so far. {table ? 'Say hello to the room!' : 'Shoutouts from tonight’s tables show here.'}</li> : null}
          {/* Latest few only: a scroll box inside the page traps thumbs on phones. */}
          {wall?.messages.slice(-6).map(m => (
            <li key={m.id} className="shout__msg">
              <span className="shout__name">{m.name} <span className="shout__table">Table {m.table}</span></span>
              <span className="shout__text">{m.text}</span>
              <time className="shout__time" dateTime={m.at}>{ago(now - Date.parse(m.at))}</time>
            </li>
          ))}
        </ol>
        {table ? (
          <form className="shout__form" onSubmit={send}>
            <label className="sr-only" htmlFor="shout-input">Send a shoutout</label>
            <input id="shout-input" value={text} onChange={e => { setText(e.target.value); setError(''); }} maxLength={140} placeholder="Say something to the room…" enterKeyHint="send" autoComplete="off" />
            <button type="submit" disabled={busy || !text.trim()}>{busy ? 'Sending' : 'Send'}</button>
            <p className={`shout__note${error ? ' shout__note--bad' : ''}`} role={error ? 'alert' : undefined}>
              {error || `Everyone using the app sees this, with ${account ? 'your first name and ' : ''}Table ${table}.`}
            </p>
          </form>
        ) : <p className="shout__note shout__scan">At the cafe? Scan the QR code on your table to post.</p>}
      </div>
    </section>
  );
}

/** Asks the phone where it is and gets the same pass that ordering uses. */
async function atCafe(): Promise<boolean> {
  const spot = await new Promise<GeolocationPosition | undefined>(done => {
    if (!navigator.geolocation) return done(undefined);
    setTimeout(() => done(undefined), 15_000); // some in-app browsers never answer
    navigator.geolocation.getCurrentPosition(done, () => done(undefined), { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 });
  });
  if (!spot) return false;
  const { latitude: lat, longitude: lng, accuracy } = spot.coords;
  return (await fetch('/api/here', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lat, lng, accuracy }) })).ok;
}

function ago(ms: number) {
  const m = Math.floor(ms / 60e3);
  return m < 1 ? 'now' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h`;
}
