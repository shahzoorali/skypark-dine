'use client';

/**
 * Skypark community rails:
 *  - EventsRail: Hyderabad events from ravist.in/hyd (lib/events)
 *  - ReelsRail: Skypark's own Instagram reels (lib/reels)
 */

import { useEffect, useRef, useState } from 'react';
import { Wordmark } from '@/components/Wordmark';
import type { CafeEvent } from '@/lib/events';

/* ── Events ── */

export function EventsRail({ events }: { events: CafeEvent[] }) {
  return (
    <section className="home__section" aria-labelledby="events-title">
      <div className="home__section-head">
        <h2 id="events-title" className="home__h2">What&rsquo;s on</h2>
        <span className="community__tag">
          <a href="https://ravist.in/hyd" target="_blank" rel="noopener noreferrer">
            via <img src="/brand/ravist.svg" alt="ravist" width={46} height={11} />
          </a>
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

/* ── Reels ── */

/** Skypark's Instagram reels (lib/reels.ts). Most can't play outside Instagram, so a tap opens them there. */
export function ReelsRail({ reels }: { reels: { id: string; title: string; cover: string }[] }) {
  return (
    <section className="home__section" aria-labelledby="shorts-title">
      <div className="home__section-head">
        <h2 id="shorts-title" className="home__h2 home__h2--brand"><Wordmark height={30} /> shorts</h2>
        <span className="community__tag"><a href="https://www.instagram.com/skyparkcafe/reels/" target="_blank" rel="noopener noreferrer">@skyparkcafe</a></span>
      </div>
      <ul className="rail">
        {reels.map(r => (
          <li key={r.id}>
            <a className="short" href={`https://www.instagram.com/reel/${r.id}/`} target="_blank" rel="noopener noreferrer">
              <span className="short__frame short__poster">
                <img src={r.cover} alt="" loading="lazy" decoding="async" />
                <span className="short__play" aria-hidden="true">▶</span>
              </span>
              <span className="short__title">{r.title}</span>
              <span className="sr-only">Watch on Instagram</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
