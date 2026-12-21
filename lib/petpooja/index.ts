import type { Menu } from '@/lib/menu';
import { fetchDineInMenu } from './client';
import { mockMenuResponse } from './mock';
import { normalizeMenu } from './normalize';
import { readLastGood, saveLastGood } from '@/lib/menuSnapshot';

export { PetpoojaError } from './client';

type Source = Menu['source'];

function activeSource(): Source {
  return process.env.MENU_SOURCE === 'petpooja' ? 'petpooja' : 'mock';
}

/**
 * Cache key for the current menu window.
 *
 * PetPooja can schedule a category to a time range (Skypark plans a weekday
 * 12:00-18:00 add-on menu). A plain TTL cache would happily serve a stale
 * window across the boundary, so the key carries the window the request falls
 * in and the entry is dropped when the window changes.
 *
 * Windows are evaluated in IST because that is what the POS is configured in.
 */
export function menuWindowKey(now = new Date()): string {
  const ist = new Date(now.getTime() + (5 * 60 + 30) * 60 * 1000);
  const day = ist.getUTCDay(); // 0 = Sunday
  const hour = ist.getUTCHours();
  const weekday = day >= 1 && day <= 5;
  const bunkingHours = weekday && hour >= 12 && hour < 18;
  return `${ist.toISOString().slice(0, 10)}:${bunkingHours ? 'bunking' : 'standard'}`;
}

interface CacheEntry {
  key: string;
  expiresAt: number;
  menu: Menu;
}

// One entry per table (a single shared slot made guests on different tables
// evict each other and refetch from PetPooja on nearly every page).
const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<Menu>>();
const MAX_ENTRIES = 80;
function remember(entry: CacheEntry) {
  cache.delete(entry.key);
  cache.set(entry.key, entry);
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value!);
}

// One PetPooja call a minute at most, shared by every guest: short enough
// that an item the owner switches off shows as sold out within ~2 minutes
// (this TTL + the pages' 60 s stock poll).
const TTL_MS = Number(process.env.MENU_CACHE_TTL_MS ?? 60 * 1000);

export async function getMenu(
  options: { tableNo?: string; force?: boolean } = {},
): Promise<Menu> {
  const key = `${menuWindowKey()}:${options.tableNo ?? 'default'}`;
  const now = Date.now();

  const hit = cache.get(key);
  if (!options.force && hit && hit.expiresAt > now) return hit.menu;
  // Many guests opening pages at once share one PetPooja call.
  const pending = !options.force && inflight.get(key);
  if (pending) return pending;
  const run = loadMenu(options, key, now).finally(() => inflight.delete(key));
  if (!options.force) inflight.set(key, run);
  return run;
}

async function loadMenu(options: { tableNo?: string; force?: boolean }, key: string, now: number): Promise<Menu> {

  const source = activeSource();
  // A table number PetPooja does not know (a mistyped or old QR) must not
  // take the menu down: fall back to the default table's menu.
  let menu: Menu;
  try {
    const raw =
      source === 'petpooja'
        ? await fetchDineInMenu(options.tableNo).catch(error => {
            if (!options.tableNo) throw error;
            return fetchDineInMenu();
          })
        : mockMenuResponse();
    menu = normalizeMenu(raw, source);
  } catch (error) {
    // PetPooja down: keep menu pages up with the last good copy (not for
    // forced fetches — the health check and admin sync must see the failure).
    if (options.force) throw error;
    const backup = await readLastGood().catch(() => undefined);
    if (!backup) throw error;
    console.error('[menu] PetPooja failed; serving the saved copy from', backup.fetchedAt, error);
    const menu = { ...backup, fromBackup: true };
    remember({ key, expiresAt: now + 30_000, menu });
    return menu;
  }

  remember({ key, expiresAt: now + TTL_MS, menu });
  await saveLastGood(menu);
  return menu;
}
