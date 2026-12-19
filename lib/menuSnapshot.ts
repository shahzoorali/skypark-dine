import type { Menu } from '@/lib/menu';
import { readDoc, updateDoc } from '@/lib/docStore';

/**
 * Two saved copies of the menu (DynamoDB on Amplify, ./data locally):
 * - `menu-lastgood`: the last menu PetPooja returned, saved automatically
 *   (at most every 15 min per server). Served when PetPooja is down, so
 *   menu pages keep working.
 * - `menu-reviewed`: a compact copy saved when an admin marks the menu as
 *   reviewed on /owner/menu; the page shows what changed since.
 */

const SAVE_EVERY_MS = 15 * 60 * 1000;
let lastSavedAt = 0;

export async function saveLastGood(menu: Menu): Promise<void> {
  if (menu.source !== 'petpooja' || Date.now() - lastSavedAt < SAVE_EVERY_MS) return;
  lastSavedAt = Date.now();
  try {
    await updateDoc<{ menu?: Menu }, void>('menu-lastgood', () => ({}), d => { d.menu = menu; });
  } catch (error) {
    lastSavedAt = 0;
    console.error('[menu] could not save the backup copy', error);
  }
}

export async function readLastGood(): Promise<Menu | undefined> {
  return (await readDoc<{ menu?: Menu }>('menu-lastgood', () => ({}))).menu;
}

export interface SnapItem { name: string; price: number; fromPrice: boolean; diet: string; section: string; description?: string; /** In a section PetPooja shows only at certain hours. */ timed?: boolean }
export interface Snap { at: string; by?: string; fetchedAt: string; items: Record<string, SnapItem> }

export function snapOf(menu: Menu): Snap {
  const items: Record<string, SnapItem> = {};
  for (const c of menu.categories) {
    for (const i of c.items) {
      items[i.id] = { name: i.name, price: i.price, fromPrice: i.fromPrice, diet: i.diet, section: c.name, ...(i.description ? { description: i.description } : {}), ...(c.timings ? { timed: true } : {}) };
    }
  }
  return { at: new Date().toISOString(), fetchedAt: menu.fetchedAt, items };
}

export async function readReviewed(): Promise<Snap | undefined> {
  return (await readDoc<{ snap?: Snap }>('menu-reviewed', () => ({}))).snap;
}

export async function saveReviewed(menu: Menu, by: string): Promise<Snap> {
  const snap = { ...snapOf(menu), by };
  await updateDoc<{ snap?: Snap }, void>('menu-reviewed', () => ({}), d => { d.snap = snap; });
  return snap;
}

export interface MenuDiff {
  added: { id: string; name: string; section: string; price: number }[];
  removed: { id: string; name: string; section: string; price: number }[];
  price: { id: string; name: string; from: number; to: number }[];
  renamed: { id: string; from: string; to: string }[];
  moved: { id: string; name: string; from: string; to: string }[];
  diet: { id: string; name: string; from: string; to: string }[];
  described: { id: string; name: string }[];
  /** Dishes in time-limited sections that come and go with the hour — not real changes. */
  timed: number;
}

export function diffSnaps(before: Snap, after: Snap): MenuDiff {
  const d: MenuDiff = { added: [], removed: [], price: [], renamed: [], moved: [], diet: [], described: [], timed: 0 };
  for (const [id, b] of Object.entries(after.items)) {
    const a = before.items[id];
    if (!a && b.timed) { d.timed++; continue; }
    if (!a) { d.added.push({ id, name: b.name, section: b.section, price: b.price }); continue; }
    if (a.price !== b.price || a.fromPrice !== b.fromPrice) d.price.push({ id, name: b.name, from: a.price, to: b.price });
    if (a.name !== b.name) d.renamed.push({ id, from: a.name, to: b.name });
    if (a.section !== b.section) d.moved.push({ id, name: b.name, from: a.section, to: b.section });
    if (a.diet !== b.diet) d.diet.push({ id, name: b.name, from: a.diet, to: b.diet });
    if ((a.description ?? '') !== (b.description ?? '')) d.described.push({ id, name: b.name });
  }
  for (const [id, a] of Object.entries(before.items)) {
    if (!after.items[id] && a.timed) d.timed++;
    else if (!after.items[id]) d.removed.push({ id, name: a.name, section: a.section, price: a.price });
  }
  return d;
}

export const diffCount = (d: MenuDiff) => Object.values(d).reduce((n: number, list) => n + (Array.isArray(list) ? list.length : 0), 0);
