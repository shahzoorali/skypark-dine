'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const keyOf = (url: URL | Location) => `${url.pathname}?${new URLSearchParams(url.search).toString()}`;

/**
 * Thin orange bar at the top while a page is on its way: starts on any tap
 * on an in-app link and on the browser's Back/Forward, and finishes once the
 * page it was heading for is showing (straight away when it came from cache).
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const shown = `${pathname}?${search}`;
  const [target, setTarget] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const safety = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const start = (to: string) => {
      setTarget(to);
      setFinishing(false);
      clearTimeout(safety.current);
      safety.current = setTimeout(() => setTarget(null), 12_000);
    };
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.('a');
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin) return;
      if (keyOf(url) === keyOf(location)) return; // same page or a jump within it
      start(keyOf(url));
    };
    // Back/Forward: the address has already changed when this fires.
    const onPop = () => start(keyOf(location));
    document.addEventListener('click', onClick, true); // capture: <Link> cancels the click before it bubbles
    window.addEventListener('popstate', onPop);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPop);
      clearTimeout(safety.current);
    };
  }, []);

  // Arrived (adjusting state while rendering, as React advises for this).
  if (target && target === shown && !finishing) setFinishing(true);

  useEffect(() => {
    if (!finishing) return;
    clearTimeout(safety.current);
    const t = setTimeout(() => { setTarget(null); setFinishing(false); }, 350);
    return () => clearTimeout(t);
  }, [finishing]);

  const state = finishing ? 'done' : target ? 'loading' : 'idle';
  return <div className={`navprogress navprogress--${state}`} aria-hidden="true" />;
}
