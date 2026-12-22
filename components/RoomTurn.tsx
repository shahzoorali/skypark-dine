'use client';

import { usePathname } from 'next/navigation';
import { useEffect, ViewTransition } from 'react';

const depth = (path: string) => path.split('/').filter(Boolean).length;
const isAdmin = (path: string) => path === '/owner' || path.startsWith('/owner/');

/**
 * Turns the whole screen like the corner of a room between guest pages.
 *
 * The empty keyed <ViewTransition> only makes React start a browser view
 * transition when the page changes; the page itself sits outside it, so the
 * browser animates its picture of the whole screen (`root` in globals.css,
 * "Room turn"). The layout names <html> `root` inline: React otherwise
 * removes the whole-screen picture from its transitions. React starts it once
 * the next page is ready, so a slow connection never freezes the old one.
 * Browsers without support just switch. So do the browser's own Back/Forward:
 * React shows those at once, and iPhones already animate the swipe.
 */
export function RoomTurn() {
  const pathname = usePathname();

  // Which way to turn: back for breadcrumbs and pages nearer home, else forward.
  useEffect(() => {
    const root = document.documentElement;
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a');
      if (!link || link.target === '_blank') return;
      const url = new URL(link.href, location.href);
      const here = location.pathname;
      if (url.origin !== location.origin || url.pathname === here) return;
      const back = Boolean(link.closest('.crumbs')) || depth(url.pathname) < depth(here);
      if (isAdmin(url.pathname) || isAdmin(here)) delete root.dataset.turn;
      else root.dataset.turn = back ? 'back' : 'forward';
    };
    // One turn per tap: the page filling in after its placeholder is a second
    // transition, which starts as this one ends and must not turn again.
    const onEnd = (event: AnimationEvent) => {
      if (event.animationName.startsWith('room-in')) delete root.dataset.turn;
    };
    document.addEventListener('click', onClick, true); // capture: <Link> cancels the click before it bubbles
    root.addEventListener('animationend', onEnd);
    return () => {
      document.removeEventListener('click', onClick, true);
      root.removeEventListener('animationend', onEnd);
    };
  }, []);

  return (
    <ViewTransition key={isAdmin(pathname) ? 'admin' : pathname}>
      <span className="roomturn" aria-hidden="true" />
    </ViewTransition>
  );
}
