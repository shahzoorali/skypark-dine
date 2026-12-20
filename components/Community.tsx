'use client';

/**
 * Skypark community surfaces — ALL PLACEHOLDERS:
 *  - EventsRail: data from lib/events (borrowed from ravist.in/hyd)
 *  - ShortsRail: random public YouTube Shorts, not Skypark's own
 *  - ShoutoutWall: demo chat; posts stay in this browser only
 */

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Wordmark } from '@/components/Wordmark';
import type { CafeEvent } from '@/lib/events';

/* ── Events ── */

export function EventsRail({ events, live }: { events: CafeEvent[]; live: boolean }) {
  return (
    <section className="home__section" aria-labelledby="events-title">
      <div className="home__section-head">
        <h2 id="events-title" className="home__h2">What&rsquo;s on</h2>
        <span className="community__tag">
          {live ? (
            <a href="https://ravist.in/hyd" target="_blank" rel="noopener noreferrer">
              via <img src="/brand/ravist.svg" alt="ravist" width={46} height={11} />
            </a>
          ) : 'Demo'}
        </span>
      </div>
      <ul className="rail">
        {events.map(e => {
          const d = new Date(`${e.date}T00:00:00`);
          return (
            <li key={e.id} className="event">
              <a href={e.url} target="_blank" rel="noopener noreferrer" className="event__link">
                <span className="event__media">
                  {e.video ? (
                    <InViewVideo src={e.video} poster={e.poster} />
                  ) : e.poster ? <img src={e.poster} alt="" loading="lazy" decoding="async" /> : null}
                  <span className="event__date">
                    <b>{d.getDate()}</b>
                    {d.toLocaleString('en-IN', { month: 'short' })}
                  </span>
                </span>
                <span className="event__title">{e.title}</span>
                <span className="event__meta">
                  {e.venue}
                  {e.startTime ? ` · ${e.startTime}` : ''}
                  {e.price ? ` · ₹${e.price}` : ''}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * A silent looping clip that downloads and plays only while it is on screen;
 * otherwise just its still poster. Saves mobile data on the sideways rail.
 */
function InViewVideo({ src, poster }: { src: string; poster?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    const video = ref.current;
    if (!video || typeof IntersectionObserver === 'undefined') return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !reduce) {
        setStarted(true);
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    }, { threshold: 0.6 });
    io.observe(video);
    return () => io.disconnect();
  }, []);
  return <video ref={ref} src={started ? src : undefined} autoPlay={started} poster={poster} muted loop playsInline preload="none" aria-hidden="true" />;
}

/* ── Shorts ── */

const SHORTS = [
  { id: '4SmmgM5WuIU', title: 'Swan pour, behind the bar' },
  { id: '0FMsHJhvqcE', title: 'Hyderabad food crawl' },
  { id: '6kF7sQFQso0', title: 'When the beat drops' },
  { id: '5ynTPMCMI-I', title: 'Tulip latte, slow' },
  { id: '1jRloglbpP4', title: 'Friday night energy' },
  { id: '9gWKzBOXiO8', title: 'Latte art, levelled up' },
];

export function ShortsRail() {
  const [playing, setPlaying] = useState<string | null>(null);
  return (
    <section className="home__section" aria-labelledby="shorts-title">
      <div className="home__section-head">
        <h2 id="shorts-title" className="home__h2 home__h2--brand"><Wordmark height={30} /> shorts</h2>
        <span className="community__tag">Placeholder</span>
      </div>
      <ul className="rail">
        {SHORTS.map(s => (
          <li key={s.id} className="short">
            {playing === s.id ? (
              <iframe
                className="short__frame"
                src={`https://www.youtube-nocookie.com/embed/${s.id}?autoplay=1&playsinline=1&rel=0`}
                title={s.title}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <button type="button" className="short__frame short__poster" onClick={() => setPlaying(s.id)}>
                <img src={`https://i.ytimg.com/vi/${s.id}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" />
                <span className="short__play" aria-hidden="true">▶</span>
                <span className="sr-only">Play {s.title}</span>
              </button>
            )}
            <span className="short__title">{s.title}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ── Shoutouts ── */

type Msg = { id: number; name: string; text: string; at: number; mine?: boolean };

const SEED: Omit<Msg, 'id' | 'at'>[] = [
  { name: 'Table 4', text: 'The cold coffee here is unreal 🔥' },
  { name: 'Aisha', text: 'Happy birthday Rohan!! 🎂 from table 7' },
  { name: 'Vikram', text: 'DJ please play some Afro house later 🙏' },
  { name: 'Table 12', text: 'Sunset view from the terrace right now 🌇' },
];

const TRICKLE = [
  'Who ordered the sizzling brownie? Jealous 😍',
  'Shoutout to the staff, super quick service tonight!',
  'Anyone going to the gig on Friday?',
  'Requesting some Bollywood retro next 🎶',
  'First time here, the vibe is 10/10',
  'Table 9 says hi 👋',
];
const NAMES = ['Sana', 'Table 3', 'Karthik', 'Meera', 'Table 15', 'Arjun'];

export function ShoutoutWall() {
  const [msgs, setMsgs] = useState<Msg[]>(() => {
    const now = Date.now();
    return SEED.map((m, i) => ({ ...m, id: i, at: now - (SEED.length - i) * 4 * 60e3 }));
  });
  const [text, setText] = useState('');
  // Relative times depend on the clock: render them only in the browser.
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const listRef = useRef<HTMLOListElement>(null);
  const nextId = useRef(100);

  // Fake activity so the wall feels alive in the demo.
  useEffect(() => {
    const t = setInterval(() => {
      const i = Math.floor(Math.random() * TRICKLE.length);
      setMsgs(m => [...m.slice(-30), { id: nextId.current++, name: NAMES[i], text: TRICKLE[i], at: Date.now() }]);
    }, 15000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs]);

  function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setMsgs(m => [...m, { id: nextId.current++, name: 'You', text: body.slice(0, 140), at: Date.now(), mine: true }]);
    setText('');
  }

  return (
    <section className="home__section" aria-labelledby="shout-title">
      <div className="home__section-head">
        <h2 id="shout-title" className="home__h2">Shoutouts</h2>
        <span className="community__tag"><span className="live-dot" /> Demo</span>
      </div>
      <div className="shout">
        <ol className="shout__list" ref={listRef} aria-live="polite">
          {/* Latest few only: a scroll box inside the page traps thumbs on phones. */}
          {msgs.slice(-4).map(m => (
            <li key={m.id} className={`shout__msg${m.mine ? ' shout__msg--mine' : ''}`}>
              <span className="shout__name">{m.name}</span>
              <span className="shout__text">{m.text}</span>
              <time className="shout__time">{mounted ? ago(m.at) : null}</time>
            </li>
          ))}
        </ol>
        <form className="shout__form" onSubmit={send}>
          <label className="sr-only" htmlFor="shout-input">Send a shoutout</label>
          <input
            id="shout-input"
            value={text}
            onChange={e => setText(e.target.value)}
            maxLength={140}
            placeholder="Say something to the room…"
            enterKeyHint="send"
          />
          <button type="submit" disabled={!text.trim()}>Send</button>
        </form>
      </div>
    </section>
  );
}

const noop = () => () => {};

function ago(at: number) {
  const m = Math.round((Date.now() - at) / 60e3);
  return m < 1 ? 'now' : `${m}m`;
}
