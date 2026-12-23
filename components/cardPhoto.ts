'use client';

import { useSyncExternalStore } from 'react';

/** The guest's own picture (card back and header). Kept on this phone only, never uploaded. */
const PHOTO_KEY = 'sp_card_photo';
const photoListeners = new Set<() => void>();
export function usePhoto(): [string | null, (v: string | null) => void] {
  const photo = useSyncExternalStore(
    l => (photoListeners.add(l), () => { photoListeners.delete(l); }),
    () => { try { return localStorage.getItem(PHOTO_KEY); } catch { return null; } },
    () => null,
  );
  const set = (v: string | null) => {
    try { if (v) localStorage.setItem(PHOTO_KEY, v); else localStorage.removeItem(PHOTO_KEY); } catch {}
    photoListeners.forEach(l => l());
  };
  return [photo, set];
}
