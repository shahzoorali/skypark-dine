'use client';

/**
 * Skypark Radio, powered by ravist intelligence: the live stream from
 * stream.ravist.in (128 kbps MP3, 24/7).
 *
 * One shared player and state drive both the big homepage banner and the
 * slim bar pinned at the top of every page. On the homepage the bar stays
 * hidden while the banner is on screen, so there are never two players in view.
 */

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Wordmark } from '@/components/Wordmark';
import { usePathname } from 'next/navigation';

export const STATION = {
  title: 'Ravist Radio',
  by: 'House & techno · 24/7',
  cover: '/radio/ravist-live.svg',
  stream: 'https://stream.ravist.in/',
};

type Status = 'idle' | 'connecting' | 'live' | 'error';
type Now = { artist: string; track: string; genre: string | null; art: string | null; release: string | null };
type State = { status: Status; bannerInView: boolean; now: Now | null };
// Start "in view" so the homepage renders with the bar tucked away (server and
// first client paint agree); the banner's observer corrects it right after.
let state: State = { status: 'idle', bannerInView: true, now: null };
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach(l => l());
};
const subscribe = (l: () => void) => (listeners.add(l), () => { listeners.delete(l); });
const SERVER: State = state;

/* ── The one audio element, created on the first tap (needed on iOS) ── */

let audio: HTMLAudioElement | null = null;

function player(): HTMLAudioElement {
  if (audio) return audio;
  const a = new Audio();
  a.preload = 'none';
  a.addEventListener('playing', () => set({ status: 'live' }));
  a.addEventListener('waiting', () => { if (state.status !== 'idle') set({ status: 'connecting' }); });
  a.addEventListener('error', () => { if (state.status !== 'idle') set({ status: 'error' }); });
  // Stopped from outside (headphones unplugged, lock screen, another app).
  a.addEventListener('pause', () => { if (state.status !== 'idle') stop(); });
  audio = a;
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play', () => start());
    navigator.mediaSession.setActionHandler('pause', () => stop());
    navigator.mediaSession.setActionHandler('stop', () => stop());
  }
  return a;
}

/* ── Now playing, via our cached /api/radio/now ── */

let pollTimer: ReturnType<typeof setTimeout> | null = null;
let pollUsers = 0;

async function refreshNow() {
  try {
    const res = await fetch('/api/radio/now', { cache: 'no-store' });
    const { now } = (await res.json()) as { now: Now | null };
    const same = now && state.now && now.artist === state.now.artist && now.track === state.now.track && now.art === state.now.art;
    if (!same) { set({ now }); syncMediaSession(); }
  } catch { /* keep the last song */ }
}

function schedulePoll() {
  if (pollTimer) clearTimeout(pollTimer);
  if (pollUsers === 0) { pollTimer = null; return; }
  // Every 15s while playing; once a minute when only showing the card.
  const wait = state.status === 'live' || state.status === 'connecting' ? 15_000 : 60_000;
  pollTimer = setTimeout(async () => {
    if (document.visibilityState === 'visible' || state.status !== 'idle') await refreshNow();
    schedulePoll();
  }, wait);
}

function usePollNow() {
  useEffect(() => {
    pollUsers++;
    if (pollUsers === 1) { void refreshNow(); schedulePoll(); }
    return () => { pollUsers--; if (pollUsers === 0) schedulePoll(); };
  }, []);
}

function syncMediaSession() {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || state.status === 'idle') return;
  const n = state.now;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: n ? n.track : STATION.title,
    artist: n ? n.artist : 'ravist intelligence',
    album: n?.release ?? 'Skypark Radio · ravist',
    artwork: n?.art
      ? [{ src: n.art, sizes: '1000x1000', type: 'image/jpeg' }]
      : [{ src: STATION.cover, sizes: '600x600', type: 'image/svg+xml' }],
  });
}

function start() {
  const a = player();
  set({ status: 'connecting' });
  // A fresh URL joins the live edge instead of resuming a stale buffer.
  a.src = `${STATION.stream}?t=${Date.now()}`;
  a.play().catch(() => set({ status: 'error' }));
  syncMediaSession();
  // Fresh song info right away, then poll at the faster playing rate.
  void refreshNow().then(schedulePoll);
}

function stop() {
  set({ status: 'idle' });
  if (!audio) return;
  audio.pause();
  // Drop the connection so a paused live stream doesn't keep using data.
  audio.removeAttribute('src');
  audio.load();
}

function useRadio() {
  const s = useSyncExternalStore(subscribe, () => state, () => SERVER);
  const on = s.status === 'connecting' || s.status === 'live';
  const n = s.now;
  return {
    ...s,
    on,
    toggle: () => (on ? stop() : start()),
    title: n ? n.track : STATION.title,
    by: n ? [n.artist, n.genre].filter(Boolean).join(' · ') : STATION.by,
    cover: n?.art ?? STATION.cover,
  };
}

const label = (status: Status) =>
  status === 'live' ? 'Live' : status === 'connecting' ? 'Connecting…' : status === 'error' ? 'Stream unavailable' : '';

function Brand({ height = 10 }: { height?: number }) {
  return (
    <span className="radio__brand">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/ravist.svg" alt="ravist" height={height} width={height * 4.2} /> intelligence
    </span>
  );
}

function Eq({ on }: { on: boolean }) {
  return (
    <span className={`radio__eq${on ? ' radio__eq--on' : ''}`} aria-hidden="true">
      <i /><i /><i /><i />
    </span>
  );
}

function PlayIcon({ status }: { status: Status }) {
  if (status === 'connecting') return <span className="radio__spin" aria-hidden="true" />;
  return <>{status === 'live' ? '❚❚' : '▶'}</>;
}

/** Slim bar pinned to the top of every page. */
export function RadioBar() {
  const { status, on, toggle, bannerInView, title, by, cover } = useRadio();
  const pathname = usePathname();
  usePollNow();
  // Staff and owner screens don't get the guest radio; headers there sit at the top.
  if (pathname?.startsWith('/owner')) return <style>{':root{--radio-h:0px}'}</style>;
  // Homepage: the bar floats over the page and slides in once the banner is
  // scrolled away. It never takes up space, so showing it moves nothing.
  const home = pathname === '/';
  const away = home && bannerInView;
  return (
    <>
      {away ? <style>{':root{--radio-h:0px}'}</style> : null}
      <div
        className={`radio${home ? ' radio--float' : ''}${away ? ' radio--away' : ''}`}
        role="region"
        aria-label="Skypark Radio by ravist intelligence"
        aria-hidden={away || undefined}
        inert={away || undefined}
      >
        <div className="radio__inner">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="radio__thumb" src={cover} alt="" width={36} height={36} referrerPolicy="no-referrer" />
          <span className="radio__info">
            <span className="radio__title">{title}</span>
            <span className="radio__sub" aria-live="polite">
              <Brand /> <span aria-hidden="true">·</span> {status === 'live' ? by : label(status) || by}
            </span>
          </span>
          <Eq on={status === 'live'} />
          <button type="button" className="radio__btn" onClick={toggle} aria-label={on ? 'Stop radio' : 'Play radio'}>
            <PlayIcon status={status} />
          </button>
        </div>
      </div>
    </>
  );
}

/** Big banner at the top of the homepage: station cover as the image. */
export function RadioBanner() {
  const { status, on, toggle, title, by, cover, now } = useRadio();
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    set({ bannerInView: true });
    const io = new IntersectionObserver(([entry]) => set({ bannerInView: entry.isIntersecting }), { threshold: 0.15 });
    io.observe(el);
    return () => { io.disconnect(); set({ bannerInView: false }); };
  }, []);

  return (
    <section ref={ref} className={`rbanner${status === 'live' ? ' rbanner--on' : ''}`} aria-label="Skypark Radio">
      {/* key: a new song mounts a new layer, which fades in over the old one */}
      <div key={cover} className="rbanner__bg is-current" style={{ backgroundImage: `url("${cover}")` }} aria-hidden="true" />
      <div className="rbanner__cover">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={cover} src={cover} alt={now ? `${now.track} by ${now.artist}, cover` : `${STATION.title} cover`} width={600} height={600} referrerPolicy="no-referrer" />
      </div>
      <div className="rbanner__body">
        <div className="rbanner__top">
          <span className="rbanner__onair" aria-live="polite">
            <span className="live-dot" /> {label(status) || <><Wordmark tone="cream" height={16} /> Radio</>}
          </span>
        </div>
        <div className="rbanner__text">
          <p className="rbanner__title">{title}</p>
          <p className="rbanner__by">{by} · <Brand height={9} /></p>
          <p className="rbanner__note">
            {status === 'error' ? 'Couldn’t reach the stream. Tap play to try again.' : now ? `Now on Ravist Radio${now.release ? ` · ${now.release}` : ''}` : 'Live from stream.ravist.in'}
          </p>
        </div>
        <div className="rbanner__controls">
          <button type="button" className="rbanner__play" onClick={toggle} aria-label={on ? 'Stop radio' : 'Play radio'}>
            <PlayIcon status={status} />
          </button>
          <Eq on={status === 'live'} />
        </div>
      </div>
    </section>
  );
}
