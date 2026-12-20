'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** The chips row on category pages: brings the current section's chip into view on load. */
export function CatNavScroll({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = ref.current;
    const pill = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (row && pill) row.scrollLeft = pill.offsetLeft - row.clientWidth / 2 + pill.clientWidth / 2;
  }, []);
  return <div className="catnav__scroll" ref={ref}>{children}</div>;
}
