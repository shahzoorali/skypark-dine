import { dataFile } from '@/lib/dataDir';
/**
 * Guest profiles.
 *
 * A guest is recognised by an anonymous id in a cookie, created only after
 * they accept the notice (India's DPDP Act: tell people what is collected and
 * why, and let them say no). Later they can attach a verified phone number to
 * carry the profile across phones and match it to PetPooja bills; the
 * `phone` field is reserved for that and not collected yet.
 *
 * What we learn: visits (new vs returning), which dishes they open, favourite,
 * review or ask the AI waiter about. That is turned into taste signals
 * (sections, veg/non-veg, spice) for recommendations.
 *
 * Storage: like reviews, a JSON file for development only. Swap `guestStore`
 * for DynamoDB before launch (Amplify's filesystem does not persist).
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Menu, MenuItem } from '@/lib/menu';
import { slugify } from '@/lib/photos';

export const GUEST_COOKIE = 'sp_guest';
export const CONSENT_COOKIE = 'sp_consent';

/** A gap this long between requests starts a new visit. */
const VISIT_GAP_MS = 3 * 60 * 60 * 1000;

export type GuestEvent = 'view' | 'favourite' | 'unfavourite' | 'ask';

export interface GuestProfile {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  visits: number;
  /** Reserved for verified phone linking (WhatsApp OTP), not collected yet. */
  phone?: string;
  favourites: string[];
  /** Dish slug -> interest score (views 1, AI waiter mentions 2). */
  interest: Record<string, number>;
  /** Most recent first, capped. */
  recentlyViewed: string[];
  loyalty?: LoyaltyCard;
}

export interface LoyaltyCard {
  joinedAt: string;
  /** Stamps toward the next reward. */
  stamps: number;
  /** Rewards earned and not yet used. */
  rewardsAvailable: number;
  rewardsRedeemed: number;
  history: { type: 'stamp' | 'reward' | 'redeem'; at: string }[];
}

/** Short, human-readable member number staff can read out (not the cookie id). */
export function memberCode(profile: GuestProfile): string {
  return `SP-${profile.id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

export interface GuestStore {
  get(id: string): Promise<GuestProfile | undefined>;
  /** Owner dashboard: every profile. */
  all(): Promise<GuestProfile[]>;
  save(profile: GuestProfile): Promise<void>;
  remove(id: string): Promise<void>;
}

// ── Dev JSON-file store ─────────────────────────────────────────

const FILE = dataFile('guests.json');
let queue: Promise<unknown> = Promise.resolve();

async function readAll(): Promise<Record<string, GuestProfile>> {
  try {
    return JSON.parse(await fs.readFile(FILE, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw error;
  }
}

function write(mutate: (all: Record<string, GuestProfile>) => void) {
  const run = queue.then(async () => {
    const all = await readAll();
    mutate(all);
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.writeFile(FILE, JSON.stringify(all, null, 2));
  });
  queue = run.catch(() => undefined);
  return run;
}

export const guestStore: GuestStore = {
  async get(id) {
    return (await readAll())[id];
  },
  async all() {
    return Object.values(await readAll());
  },
  save(profile) {
    return write(all => { all[profile.id] = profile; });
  },
  remove(id) {
    return write(all => { delete all[id]; });
  },
};

// ── Profile logic ───────────────────────────────────────────────

export function newProfile(): GuestProfile {
  const now = new Date().toISOString();
  return { id: randomUUID(), createdAt: now, lastSeenAt: now, visits: 1, favourites: [], interest: {}, recentlyViewed: [] };
}

/** Bumps the visit count when the guest comes back after a gap. */
export function touch(profile: GuestProfile, now = Date.now()): GuestProfile {
  if (now - Date.parse(profile.lastSeenAt) > VISIT_GAP_MS) profile.visits += 1;
  profile.lastSeenAt = new Date(now).toISOString();
  return profile;
}

export function record(profile: GuestProfile, event: GuestEvent, dishSlug: string): GuestProfile {
  const bump = (by: number) => {
    profile.interest[dishSlug] = (profile.interest[dishSlug] ?? 0) + by;
  };
  switch (event) {
    case 'view':
      bump(1);
      profile.recentlyViewed = [dishSlug, ...profile.recentlyViewed.filter(s => s !== dishSlug)].slice(0, 30);
      break;
    case 'ask':
      bump(2);
      break;
    case 'favourite':
      if (!profile.favourites.includes(dishSlug)) profile.favourites.push(dishSlug);
      bump(3);
      break;
    case 'unfavourite':
      profile.favourites = profile.favourites.filter(s => s !== dishSlug);
      break;
  }
  return profile;
}

export interface Taste {
  /** True when everything they have shown interest in is vegetarian. */
  likelyVeg: boolean;
  /** Section names, strongest first. */
  topSections: string[];
}

function indexMenu(menu: Menu) {
  const bySlug = new Map<string, { item: MenuItem; section: string }>();
  for (const category of menu.categories) {
    for (const item of category.items) bySlug.set(slugify(item.name), { item, section: category.name });
  }
  return bySlug;
}

export function taste(profile: GuestProfile, menu: Menu): Taste {
  const bySlug = indexMenu(menu);
  const sections = new Map<string, number>();
  let veg = 0;
  let other = 0;
  for (const [slug, score] of Object.entries(profile.interest)) {
    const entry = bySlug.get(slug);
    if (!entry) continue;
    sections.set(entry.section, (sections.get(entry.section) ?? 0) + score);
    if (entry.item.diet === 'veg') veg += score;
    else if (entry.item.diet !== 'unknown') other += score;
  }
  return {
    likelyVeg: veg >= 3 && other === 0,
    topSections: [...sections.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name).slice(0, 3),
  };
}

export interface Recommendations {
  favourites: MenuItem[];
  /** Dishes they keep coming back to (most interest, excluding favourites). */
  usual: MenuItem[];
  /** In-stock dishes they have not looked at, from sections they like. */
  tryNew: MenuItem[];
}

export function recommend(profile: GuestProfile, menu: Menu): Recommendations {
  const bySlug = indexMenu(menu);
  const t = taste(profile, menu);
  const pick = (slugs: string[]) =>
    slugs.map(slug => bySlug.get(slug)?.item).filter((item): item is MenuItem => Boolean(item));

  const favourites = pick(profile.favourites);
  const usual = pick(
    Object.entries(profile.interest)
      .filter(([slug, score]) => score >= 2 && !profile.favourites.includes(slug))
      .sort((a, b) => b[1] - a[1])
      .map(([slug]) => slug),
  ).filter(item => item.inStock).slice(0, 6);

  const seen = new Set(Object.keys(profile.interest));
  const tryNew: MenuItem[] = [];
  for (const section of t.topSections) {
    const category = menu.categories.find(c => c.name === section);
    for (const item of category?.items ?? []) {
      if (tryNew.length >= 6) break;
      if (!item.inStock || seen.has(slugify(item.name))) continue;
      if (t.likelyVeg && item.diet !== 'veg') continue;
      tryNew.push(item);
    }
  }
  return { favourites, usual, tryNew };
}

/** One paragraph the AI waiter can use. No raw ids, nothing sensitive. */
export function describeForWaiter(profile: GuestProfile, menu: Menu): string {
  const bySlug = indexMenu(menu);
  const t = taste(profile, menu);
  const names = (slugs: string[]) =>
    slugs.map(slug => bySlug.get(slug)?.item.name).filter(Boolean).slice(0, 6).join(', ');
  const parts = [
    profile.visits > 1 ? `Returning guest (visit ${profile.visits}).` : 'First visit.',
    profile.favourites.length ? `Favourites: ${names(profile.favourites)}.` : null,
    profile.recentlyViewed.length ? `Recently looked at: ${names(profile.recentlyViewed)}.` : null,
    t.topSections.length ? `Most interested in: ${t.topSections.join(', ')}.` : null,
    t.likelyVeg ? 'Seems to prefer vegetarian food (ask before assuming).' : null,
  ];
  return `What we know about this guest from this phone: ${parts.filter(Boolean).join(' ')} Use this to tailor suggestions, mixing in something new they haven't tried. Don't recite it back to them or mention that you track it unless they ask.`;
}
