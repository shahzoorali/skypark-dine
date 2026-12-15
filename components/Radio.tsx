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
type State = { status: Status; bannerInView: boolean };
// Start "in view" so the homepage renders with the bar tucked away (server and
// first client paint agree); the banner's observer corrects it right after.
let state: State = { status: 'idle', bannerInView: true };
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

function start() {
  const a = player();
  set({ status: 'connecting' });
  // A fresh URL joins the live edge instead of resuming a stale buffer.
  a.src = `${STATION.stream}?t=${Date.now()}`;
  a.play().catch(() => set({ status: 'error' }));
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: STATION.title,
      artist: 'ravist intelligence',
      album: 'Skypark Radio',
      artwork: [{ src: STATION.cover, sizes: '600x600', type: 'image/svg+xml' }],
    });
  }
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
  return { ...s, on, toggle: () => (on ? stop() : start()) };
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
  const { status, on, toggle, bannerInView } = useRadio();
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
          <img className="radio__thumb" src={STATION.cover} alt="" width={36} height={36} />
          <span className="radio__info">
            <span className="radio__title">{STATION.title}</span>
            <span className="radio__sub" aria-live="polite">
              <Brand /> <span aria-hidden="true">·</span> {label(status) || STATION.by}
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
  const { status, on, toggle } = useRadio();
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
      <div className="rbanner__bg is-current" style={{ backgroundImage: `url(${STATION.cover})` }} aria-hidden="true" />
      <div className="rbanner__cover">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={STATION.cover} alt={`${STATION.title} cover`} width={600} height={600} />
      </div>
      <div className="rbanner__body">
        <div className="rbanner__top">
          <span className="rbanner__onair" aria-live="polite">
            <span className="live-dot" /> {label(status) || <><Wordmark tone="cream" height={16} /> Radio</>}
          </span>
        </div>
        <div className="rbanner__text">
          <p className="rbanner__title">{STATION.title}</p>
          <p className="rbanner__by">{STATION.by} · <Brand height={9} /></p>
          <p className="rbanner__note">
            {status === 'error' ? 'Couldn’t reach the stream. Tap play to try again.' : 'Live from stream.ravist.in'}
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
