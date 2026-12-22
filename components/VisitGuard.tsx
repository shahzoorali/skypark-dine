'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { FINISHED, takeThanks, visitEnded } from '@/lib/visit';

/** After the bill is paid: opens the thank-you page, and keeps Back from reopening the table. */
export function VisitGuard() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const leaving = useRef(false); // on the way to /thanks
  useEffect(() => {
    const onFinished = () => {
      if (!takeThanks()) return;
      leaving.current = true;
      document.documentElement.dataset.turn = 'forward';
      router.replace('/thanks');
    };
    window.addEventListener(FINISHED, onFinished);
    onFinished(); // paid before this was listening (a phone reopened after paying)
    return () => window.removeEventListener(FINISHED, onFinished);
  }, [router]);

  const table = params.get('table');
  useEffect(() => { if (pathname === '/thanks') leaving.current = false; }, [pathname]);
  // Ready before it's needed, so paying never drops back to the menu on a slow connection.
  useEffect(() => { if (table) router.prefetch('/thanks'); }, [table, router]);
  useEffect(() => {
    if (!table || !visitEnded(table) || leaving.current) return;
    const rest = new URLSearchParams(params);
    rest.delete('table');
    rest.delete('k');
    router.replace(`${pathname}${rest.size ? `?${rest}` : ''}`);
  }, [table, params, pathname, router]);

  return null;
}
