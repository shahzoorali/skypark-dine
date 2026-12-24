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
  /** Shown when the radio is off, and for songs without a cover that loads. */
  cover: '/radio/skypark-cover.svg',
  /** The same picture for lock screens, which often can't show an SVG. */
  coverJpeg: '/radio/skypark-cover.jpg',
  stream: 'https://stream.ravist.in/',
};

type Status = 'idle' | 'connecting' | 'live' | 'error';
type Now = { artist: string; track: string; genre: string | null; art: string | null; release: string | null };
type State = { status: Status; bannerInView: boolean; now: Now | null; /** A song cover that didn't load. */ badArt?: string };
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
  a.addEventListener('playing', () => {
    if (stallTimer) clearTimeout(stallTimer);
    if (state.status !== 'idle') set({ status: 'live' });
  });
  a.addEventListener('waiting', () => {
    if (state.status === 'idle' || state.status === 'error') return;
    set({ status: 'connecting' });
    watchStall();
  });
  // Ignored once stopped: dropping the src on Stop fires an error of its own.
  a.addEventListener('error', () => { if (state.status === 'connecting' || state.status === 'live') fail(); });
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

/* ── Now playing, via our cached /api/radio/now — only while the radio is on ── */

const POLL_MS = 15_000;
const STALL_MS = 20_000;
let pollTimer: ReturnType<typeof setTimeout> | null = null;
let stallTimer: ReturnType<typeof setTimeout> | null = null;
// Bumped on every start/stop, so a reply that lands after Stop is ignored.
let session = 0;

async function refreshNow(id: number) {
  try {
    const res = await fetch('/api/radio/now', { cache: 'no-store' });
    if (!res.ok) return;
    const { now } = (await res.json()) as { now: Now | null };
    if (id !== session) return;
    const prev = state.now;
    const same = now === prev || (!!now && !!prev && now.artist === prev.artist && now.track === prev.track && now.art === prev.art);
    if (!same) { set({ now }); syncMediaSession(); }
  } catch { /* keep the last song */ }
}

function startPolling(id: number) {
  stopPolling();
  const tick = async () => {
    await refreshNow(id);
    if (id === session) pollTimer = setTimeout(tick, POLL_MS);
  };
  void tick();
}

function stopPolling() {
  if (pollTimer) clearTimeout(pollTimer);
  pollTimer = null;
}

// A stream that stops delivering would otherwise spin on "Connecting…" forever.
function watchStall() {
  if (stallTimer) clearTimeout(stallTimer);
  stallTimer = setTimeout(() => {
    if (state.status === 'connecting') fail();
  }, STALL_MS);
}

function fail() {
  session++;
  stopPolling();
  if (stallTimer) clearTimeout(stallTimer);
  set({ status: 'error', now: null });
  if (audio) { audio.removeAttribute('src'); audio.load(); }
}

const artOf = (s: State) => (s.now?.art && s.now.art !== s.badArt ? s.now.art : null);

function coverFailed() {
  const art = artOf(state);
  if (art) { set({ badArt: art }); syncMediaSession(); }
}

function syncMediaSession() {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || state.status === 'idle') return;
  const n = state.now;
  const art = artOf(state);
  navigator.mediaSession.metadata = new MediaMetadata({
    title: n ? n.track : STATION.title,
    artist: n ? n.artist : 'ravist intelligence',
    album: n?.release ?? 'Skypark Radio · ravist',
    artwork: art
      ? [{ src: art, sizes: '1000x1000', type: 'image/jpeg' }]
      : [{ src: STATION.coverJpeg, sizes: '1000x1000', type: 'image/jpeg' }],
  });
}

function start() {
  const a = player();
  const id = ++session;
  set({ status: 'connecting' });
  watchStall();
  // A fresh URL joins the live edge instead of resuming a stale buffer.
  a.src = `${STATION.stream}?t=${Date.now()}`;
  // Tapping Stop while connecting rejects play() — that's not a failure.
  a.play().catch(() => { if (id === session) fail(); });
  syncMediaSession();
  startPolling(id);
}

function stop() {
  session++;
  stopPolling();
  if (stallTimer) clearTimeout(stallTimer);
  // Stopped: back to the station card, so no stale song is shown.
  set({ status: 'idle', now: null });
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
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
    cover: artOf(s) ?? STATION.cover,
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
          <img className="radio__thumb" src={cover} alt="" width={36} height={36} referrerPolicy="no-referrer" onError={coverFailed} />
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
        <img key={cover} src={cover} alt={now && cover === now.art ? `${now.track} by ${now.artist}, cover` : 'Skypark Radio cover'} width={600} height={600} referrerPolicy="no-referrer" onError={coverFailed} />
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
