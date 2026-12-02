'use client';

import { useEffect, useState } from 'react';

const POLL_MS = 60_000;

/**
 * Live set of orderable item ids, or null until the first refresh. Polls only
 * while the page is visible, and refreshes as soon as the guest comes back
 * to the tab (phones park background tabs for a long time).
 */
export function useLiveStock(table?: string): Set<string> | null {
  const [available, setAvailable] = useState<Set<string> | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function refresh() {
      clearTimeout(timer);
      if (document.visibilityState === 'visible') {
        try {
          const response = await fetch(`/api/stock${table ? `?table=${encodeURIComponent(table)}` : ''}`, { cache: 'no-store' });
          if (response.ok) {
            const data: { available: string[] } = await response.json();
            if (!cancelled) setAvailable(new Set(data.available));
          }
        } catch {
          // Offline for a moment: keep showing what we last knew.
        }
      }
      if (!cancelled) timer = setTimeout(refresh, POLL_MS);
    }

    timer = setTimeout(refresh, POLL_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [table]);

  return available;
}
