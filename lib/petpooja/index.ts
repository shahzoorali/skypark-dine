import type { Menu } from '@/lib/menu';
import { PetpoojaError, fetchDineInMenu } from './client';
import { mockMenuResponse } from './mock';
import { normalizeMenu } from './normalize';
import { readLastGood, saveLastGood } from '@/lib/menuSnapshot';

export { PetpoojaError } from './client';

type Source = Menu['source'];

function activeSource(): Source {
  return process.env.MENU_SOURCE === 'petpooja' ? 'petpooja' : 'mock';
}

/**
 * The menu is fetched from PetPooja only when an admin presses "Fetch from
 * PetPooja now" (/owner/menu). Everything else (menu and dish pages, stock,
 * the AI waiter, orders) reads the saved copy (`menu-lastgood`), so a change
 * in PetPooja reaches guests when someone fetches it.
 *
 * (Time-limited sections are shown as PetPooja sent them; the Bunking
 * Hours section was deleted from PetPooja in Dec 2026.)
 */

// Saved copy, kept in memory briefly so each page doesn't re-read the database.
// Another server picks up a new fetch within this time.
const MEMORY_MS = 30_000;
let memory: { at: number; menu: Menu } | null = null;
let reading: Promise<Menu | undefined> | null = null;

async function savedCopy(): Promise<Menu | undefined> {
  if (memory && Date.now() - memory.at < MEMORY_MS) return memory.menu;
  reading ??= readLastGood()
    .then(menu => { if (menu) memory = { at: Date.now(), menu }; return menu; })
    .finally(() => { reading = null; });
  return reading;
}

export async function getMenu(options: { tableNo?: string; force?: boolean } = {}): Promise<Menu> {
  if (activeSource() === 'mock') return normalizeMenu(mockMenuResponse(), 'mock');
  if (options.force) return fetchFromPetpooja();
  const saved = await savedCopy().catch(() => memory?.menu);
  if (saved) return saved;
  // Nothing saved yet (a brand-new setup): fetch once so there is a menu.
  return fetchFromPetpooja();
}

/** The one call to PetPooja's menu: from the admin button (and once on a brand-new setup). */
async function fetchFromPetpooja(): Promise<Menu> {
  const menu = normalizeMenu(await fetchDineInMenu(), 'petpooja');
  // Never replace the guests' menu with an empty one (e.g. a blank table
  // number makes PetPooja return only its table list).
  const dishes = menu.categories.reduce((n, c) => n + c.items.length, 0);
  if (!dishes) throw new PetpoojaError('PetPooja returned no dishes, so the saved menu was kept. Check PETPOOJA_DEFAULT_TABLE_NO.');
  await saveLastGood(menu);
  memory = { at: Date.now(), menu };
  return menu;
}
