'use client';

/**
 * Skypark Radio — PREVIEW player (no audio stream yet; labelled as such), "ravist intelligence".
 * One shared state drives both the big homepage banner and the slim bar
 * pinned at the top of every page. On the homepage the bar stays hidden
 * while the banner is on screen, so there is never two players in view.
 */

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Wordmark } from '@/components/Wordmark';
import { usePathname } from 'next/navigation';

export const TRACKS = [
  { title: 'Golden Hour Grooves', by: 'Resident mix', cover: '/radio/golden-hour.svg' },
  { title: 'Deep on the Terrace', by: 'House', cover: '/radio/deep-terrace.svg' },
  { title: 'Chai & Chill', by: 'Lo-fi', cover: '/radio/chai-chill.svg' },
];

type State = { on: boolean; track: number; bannerInView: boolean };
// Start "in view" so the homepage renders with the bar tucked away (server and
// first client paint agree); the banner's observer corrects it right after.
let state: State = { on: false, track: 0, bannerInView: true };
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
        aria-label="Skypark Radio by ravist intelligence (preview)"
        aria-hidden={away || undefined}
        inert={away || undefined}
      >
        <div className="radio__inner">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="radio__thumb" src={current.cover} alt="" width={36} height={36} />
          <span className="radio__info">
            <span className="radio__title">{current.title}</span>
            <span className="radio__sub"><Brand /> <span aria-hidden="true">·</span> {on ? 'Preview · ' : ''}{current.by}</span>
          </span>
          <Eq on={on} />
          <button type="button" className="radio__btn radio__btn--ghost" onClick={next} aria-label="Next station">⏭</button>
          <button type="button" className="radio__btn" onClick={toggle} aria-label={on ? 'Pause preview' : 'Play preview'}>{on ? '❚❚' : '▶'}</button>
        </div>
      </div>
    </>
  );
}

/** Big banner at the top of the homepage: album cover as the image. */
export function RadioBanner() {
  const { on, current, toggle, next } = useRadio();
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    set({ bannerInView: true });
    // Covers are tiny SVGs: warm them so switching stations never shows a gap.
    TRACKS.forEach(t => { new Image().src = t.cover; });
    const io = new IntersectionObserver(([entry]) => set({ bannerInView: entry.isIntersecting }), { threshold: 0.15 });
    io.observe(el);
    return () => { io.disconnect(); set({ bannerInView: false }); };
  }, []);

  return (
    <section ref={ref} className={`rbanner${on ? ' rbanner--on' : ''}`} aria-label="Skypark Radio (preview)">
      {TRACKS.map(t => (
        <div
          key={t.cover}
          className={`rbanner__bg${t === current ? ' is-current' : ''}`}
          style={{ backgroundImage: `url(${t.cover})` }}
          aria-hidden="true"
        />
      ))}
      <div className="rbanner__cover">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={current.cover} src={current.cover} alt={`${current.title} cover`} width={600} height={600} />
      </div>
      <div className="rbanner__body">
        <div className="rbanner__top">
          <span className="rbanner__onair"><span className="live-dot" /> {on ? 'Now playing' : <><Wordmark tone="cream" height={16} /> Radio</>}</span>
        </div>
        <div className="rbanner__text">
          <p className="rbanner__title">{current.title}</p>
          <p className="rbanner__by">{current.by} · <Brand height={9} /></p>
          <p className="rbanner__note">Preview · live radio coming soon</p>
        </div>
        <div className="rbanner__controls">
          <button type="button" className="rbanner__play" onClick={toggle} aria-label={on ? 'Pause preview' : 'Play preview'}>
            {on ? '❚❚' : '▶'}
          </button>
          <button type="button" className="rbanner__next" onClick={next} aria-label="Next station">⏭</button>
          <Eq on={on} />
        </div>
      </div>
    </section>
  );
}
