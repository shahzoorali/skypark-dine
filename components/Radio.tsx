'use client';

/**
 * Skypark Radio — DUMMY player (no audio stream yet), "ravist intelligence".
 * One shared state drives both the big homepage banner and the slim bar
 * pinned at the top of every page. On the homepage the bar stays hidden
 * while the banner is on screen, so there is never two players in view.
 */

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';

export const TRACKS = [
  { title: 'Golden Hour Grooves', by: 'Resident mix', cover: '/radio/golden-hour.svg' },
  { title: 'Deep on the Terrace', by: 'House', cover: '/radio/deep-terrace.svg' },
  { title: 'Chai & Chill', by: 'Lo-fi', cover: '/radio/chai-chill.svg' },
];

type State = { on: boolean; track: number; bannerInView: boolean };
let state: State = { on: false, track: 0, bannerInView: false };
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach(l => l());
};
const subscribe = (l: () => void) => (listeners.add(l), () => { listeners.delete(l); });
const SERVER: State = state;

function useRadio() {
  const s = useSyncExternalStore(subscribe, () => state, () => SERVER);
  return {
    ...s,
    current: TRACKS[s.track],
    toggle: () => set({ on: !state.on }),
    next: () => set({ track: (state.track + 1) % TRACKS.length }),
  };
}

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

/** Slim bar pinned to the top of every page. */
export function RadioBar() {
  const { on, current, toggle, next, bannerInView } = useRadio();
  const pathname = usePathname();
  // Staff and owner screens don't get the guest radio; headers there sit at the top.
  const hidden = pathname?.startsWith('/owner') || (pathname === '/' && bannerInView);
  if (hidden) return <style>{':root{--radio-h:0px}'}</style>;
  return (
    <div className="radio" role="region" aria-label="Skypark Radio by ravist intelligence (demo)">
      <div className="radio__inner">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="radio__thumb" src={current.cover} alt="" width={36} height={36} />
        <span className="radio__info">
          <span className="radio__title">{current.title}</span>
          <span className="radio__sub"><Brand /> <span aria-hidden="true">·</span> {on ? '● Live · ' : ''}{current.by}</span>
        </span>
        <Eq on={on} />
        <button type="button" className="radio__btn radio__btn--ghost" onClick={next} aria-label="Next station">⏭</button>
        <button type="button" className="radio__btn" onClick={toggle} aria-label={on ? 'Pause radio' : 'Play radio'}>{on ? '❚❚' : '▶'}</button>
      </div>
    </div>
  );
}

/** Big banner at the top of the homepage: album cover as the image. */
export function RadioBanner() {
  const { on, current, toggle, next } = useRadio();
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => set({ bannerInView: entry.isIntersecting }), { threshold: 0.15 });
    io.observe(el);
    return () => { io.disconnect(); set({ bannerInView: false }); };
  }, []);

  return (
    <section ref={ref} className={`rbanner${on ? ' rbanner--on' : ''}`} aria-label="Skypark Radio (demo)">
      <div className="rbanner__bg" style={{ backgroundImage: `url(${current.cover})` }} aria-hidden="true" />
      <div className="rbanner__top">
        <span className="rbanner__onair"><span className="live-dot" /> {on ? 'On air' : 'Skypark Radio'}</span>
        <Brand height={12} />
      </div>
      <div className="rbanner__cover">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={current.cover} src={current.cover} alt={`${current.title} cover`} width={600} height={600} />
      </div>
      <div className="rbanner__meta">
        <div className="rbanner__text">
          <p className="rbanner__title">{current.title}</p>
          <p className="rbanner__by">{current.by} · Banjara Hills, Hyderabad</p>
        </div>
        <Eq on={on} />
      </div>
      <div className="rbanner__controls">
        <button type="button" className="rbanner__play" onClick={toggle} aria-label={on ? 'Pause radio' : 'Play radio'}>
          {on ? '❚❚' : '▶'}
        </button>
        <button type="button" className="rbanner__next" onClick={next} aria-label="Next station">⏭ Next station</button>
      </div>
    </section>
  );
}
