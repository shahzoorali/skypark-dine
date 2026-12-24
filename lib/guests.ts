import { deleteDoc, listDocs, readDoc, updateDoc } from '@/lib/docStore';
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

import { randomUUID } from 'node:crypto';
import { giftThresholdPaise } from '@/config/loyalty';
const loyaltyGiftPaise = () => giftThresholdPaise;
import { fits } from '@/lib/foodFit';
import type { MemberData } from '@/lib/member';
import type { Menu, MenuItem } from '@/lib/menu';
import { slugify } from '@/lib/photos';

export const GUEST_COOKIE = 'sp_guest';
export const CONSENT_COOKIE = 'sp_consent';

/** A gap this long between requests starts a new visit. */
const VISIT_GAP_MS = 3 * 60 * 60 * 1000;

export type GuestEvent = 'view' | 'favourite' | 'unfavourite' | 'ask' | 'like' | 'dislike' | 'unrate';

/** One round this guest ordered from the app. */
export interface PastOrder {
  at: string;
  table: string;
  items: { id: string; slug: string; name: string; quantity: number; price: number }[];
  total: number;
  /** Went to the kitchen. Orders without this were made in test mode and say nothing about taste. */
  live?: true;
}

const MAX_ORDERS = 50;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface GuestProfile {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  visits: number;
  /** Set when the guest signs in with Google: the same profile on any phone. */
  account?: { provider: 'google'; sub: string; email: string; name?: string; picture?: string; linkedAt: string };
  favourites: string[];
  /** Dish slug -> interest score (views 1, AI waiter mentions 2). */
  interest: Record<string, number>;
  /** Most recent first, capped. */
  recentlyViewed: string[];
  /** Rounds ordered from the app, newest first, capped. */
  orders?: PastOrder[];
  /** Dish slug -> 1 (liked) or -1 (didn't like). */
  ratings?: Record<string, 1 | -1>;
  loyalty?: LoyaltyCard;
  /** What the guest told us in the profile journey (lib/profile). */
  details?: ProfileDetails;
  /** A pending SMS code for the phone step. */
  phoneCheck?: PhoneCheck;
  /** When this guest's WhatsApp lookups ran (hourly cap, lib/profileCore). */
  waLookups?: string[];
  /** What the AI waiter has learned (lib/memory.ts). Only with the guest's yes. */
  memory?: GuestMemory;
  /** Loyalty members who said yes: visits, habits, food needs (lib/member.ts). */
  member?: MemberData;
}

export type MemoryKind = 'taste' | 'habit' | 'occasion' | 'feedback' | 'preference';
export interface MemoryFact {
  id: string;
  /** Short, third person: "Likes smoky, spicy starters". */
  text: string;
  kind: MemoryKind;
  /** 0–1; grows when the same thing comes up again. */
  confidence: number;
  at: string;
  seen: number;
}
export interface GuestMemory {
  consent?: { yes: boolean; at: string };
  facts: MemoryFact[];
  learnedAt?: string;
}

export interface DayMonth { day: number; month: number }

export interface ProfileDetails {
  firstName?: string;
  lastName?: string;
  /** Day and month only; we never ask for the year. */
  birthday?: DayMonth;
  gender?: 'male' | 'female';
  /** Set only after the number is checked (on WhatsApp, or an SMS code). */
  phone?: { country: string; e164: string; verifiedVia: 'whatsapp' | 'sms' | 'test'; verifiedAt: string };
  /** Their Instagram name, given when they said they follow @skyparkcafe (not checked with Instagram). */
  instagram?: { handle: string; followSaidAt: string };
  offersConsent?: { yes: boolean; at: string };
  diet?: string;
  allergies?: string[];
  anniversary?: DayMonth;
  foundVia?: string;
  completedAt?: string;
  extrasAt?: string;
}

export interface PhoneCheck {
  country: string;
  e164: string;
  codeHash: string;
  expiresAt: string;
  tries: number;
  /** When codes were sent (for the 30 s resend wait and 3-per-hour cap). */
  sentAt: string[];
}

export interface LoyaltyCard {
  joinedAt: string;
  /** Legacy visit stamps from the old card; unused now. */
  stamps?: number;
  /** Spend in paise toward the current card (always below one gift's worth). */
  spendPaise?: number;
  /** Lifetime spend in paise credited to the card. */
  totalSpendPaise?: number;
  /** Gifts unlocked but not yet scratched. */
  giftsToOpen?: number;
  /** Back of the card: what the guest chose to share. The photo stays on the phone. */
  personal?: CardPersonal;
  /** The look they picked (lib/cardDesigns.ts); none = the default. */
  design?: string;
  /** Rewards revealed (scratched) and not yet used. */
  rewardsAvailable: number;
  rewardsRedeemed: number;
  history: { type: 'stamp' | 'spend' | 'gift' | 'scratch' | 'reward' | 'redeem' | 'adjust'; at: string; paise?: number; ref?: string; /** Admin corrections: who and why. */ note?: string }[];
}

export interface CardPersonal {
  name?: string;
  instagram?: string;
  x?: string;
  linkedin?: string;
}

/** Short, human-readable member number staff can read out (not the cookie id). */
export function memberCode(profile: GuestProfile): string {
  return `SP-${profile.id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

export interface GuestStore {
  get(id: string): Promise<GuestProfile | undefined>;
  /** Owner dashboard: every profile. */
  all(): Promise<GuestProfile[]>;
  /** Saves a profile. Never overwrites a stored loyalty card: change cards with update(). */
  save(profile: GuestProfile): Promise<void>;
  /**
   * Changes one profile atomically (inside the store's versioned update), so
   * concurrent saves cannot lose the change. Returns fn's result, or undefined
   * if the profile does not exist.
   */
  update<R>(id: string, fn: (profile: GuestProfile) => R): Promise<R | undefined>;
  remove(id: string): Promise<void>;
  /**
   * Signs a guest in: returns the id of the profile that owns this Google
   * account, folding the phone's anonymous profile into it, or attaching the
   * account to the phone's profile on first sign-in.
   */
  signIn(currentId: string | undefined, account: NonNullable<GuestProfile['account']>): Promise<string>;
}

// ── Store: one document per guest, plus a Google-account index ──
// guest/<id>        → the profile
// guest-sub/<sub>   → { id } of the profile that owns that Google account
// (DynamoDB on Amplify, ./data locally.) One small item per guest keeps each
// save cheap and far from DynamoDB's 400 KB item limit.

const key = (id: string) => `guest/${id}`;
const subKey = (sub: string) => `guest-sub/${sub.replace(/[^A-Za-z0-9_-]/g, '')}`;
const VALID_ID = /^[A-Za-z0-9-]{1,64}$/;

/** Runs fn on one stored profile and saves it; undefined (nothing saved) if it doesn't exist. */
function change<R>(id: string, fn: (p: GuestProfile) => R): Promise<R | undefined> {
  if (!VALID_ID.test(id)) return Promise.resolve(undefined);
  return updateDoc<GuestProfile | null, R | undefined>(key(id), () => null, p => (p ? fn(p) : undefined));
}

export const guestStore: GuestStore = {
  async get(id) {
    if (!VALID_ID.test(id)) return undefined;
    return (await readDoc<GuestProfile | null>(key(id), () => null)) ?? undefined;
  },
  all() {
    return listDocs<GuestProfile>('guest/');
  },
  save(profile) {
    return writeProfile(profile);
  },
  update: change,
  async remove(id) {
    if (!VALID_ID.test(id)) return;
    const profile = await guestStore.get(id);
    await deleteDoc(key(id));
    // Forget the Google-account link too, if it still points here.
    const sub = profile?.account?.sub;
    if (sub && (await readDoc<{ id?: string } | null>(subKey(sub), () => null))?.id === id) await deleteDoc(subKey(sub));
    // And their saved waiter chats.
    await (await import('@/lib/chats')).forgetGuestChats(id).catch(() => {});
    // And their link to payments on table bills.
    await (await import('@/lib/shoutouts')).forgetShoutouts(id).catch(error => console.error('[guests] could not remove shoutouts', error));
    await (await import('@/lib/orders/store')).forgetGuestInOrders(id).catch(error => console.error('[guests] could not unlink orders', error));
  },
  async signIn(currentId, account) {
    const indexed = await readDoc<{ id?: string } | null>(subKey(account.sub), () => null);
    const owner = indexed?.id ? await guestStore.get(indexed.id) : undefined;
    const current = currentId ? await guestStore.get(currentId) : undefined;

    if (owner) {
      const anonymous = current && current.id !== owner.id && !current.account ? current : undefined;
      await change(owner.id, p => {
        p.account = { ...account, linkedAt: p.account?.linkedAt ?? account.linkedAt };
        if (anonymous) mergeInto(p, anonymous);
      });
      if (anonymous) await guestStore.remove(anonymous.id);
      return owner.id;
    }

    // First sign-in: keep this phone's profile (or start one) and attach the account.
    // A phone profile already tied to another Google account is left alone.
    const target = current && !current.account ? current : newProfile();
    // Claim the account in the index; if another server got there first, use theirs.
    const claimed = await updateDoc<{ id?: string }, string>(subKey(account.sub), () => ({}), idx => {
      if (idx.id && idx.id !== indexed?.id) return idx.id;
      idx.id = target.id;
      return target.id;
    });
    if (claimed !== target.id) return guestStore.signIn(currentId, account);
    if (target === current) await change(target.id, p => { p.account = account; });
    else { target.account = account; await writeProfile(target); }
    return target.id;
  },
};

/** Changed only through update() (atomic); a whole-profile save never rolls them back. */
const UPDATE_ONLY = ['loyalty', 'details', 'phoneCheck', 'waLookups', 'account', 'memory', 'member'] as const;

/** Writes a whole profile; never rolls back the UPDATE_ONLY fields saved in the meantime. */
function writeProfile(profile: GuestProfile): Promise<void> {
  if (!VALID_ID.test(profile.id)) return Promise.reject(new Error('bad guest id'));
  return updateDoc<GuestProfile, void>(key(profile.id), () => ({}) as GuestProfile, stored => {
    // Fields only update() changes win over the copy being saved, which may be stale.
    const kept: Partial<GuestProfile> = {};
    for (const k of UPDATE_ONLY) if (stored[k] !== undefined) (kept as Record<string, unknown>)[k] = stored[k];
    for (const k of Object.keys(stored)) delete (stored as unknown as Record<string, unknown>)[k];
    Object.assign(stored, profile, kept);
  });
}

/** Adds everything from `from` (a phone's anonymous profile) to `into`. */
function mergeInto(into: GuestProfile, from: GuestProfile) {
  into.visits += Math.max(0, from.visits - 1);
  if (Date.parse(from.lastSeenAt) > Date.parse(into.lastSeenAt)) into.lastSeenAt = from.lastSeenAt;
  if (Date.parse(from.createdAt) < Date.parse(into.createdAt)) into.createdAt = from.createdAt;
  into.favourites = [...new Set([...into.favourites, ...from.favourites])];
  for (const [slug, n] of Object.entries(from.interest)) into.interest[slug] = (into.interest[slug] ?? 0) + n;
  into.recentlyViewed = [...new Set([...from.recentlyViewed, ...into.recentlyViewed])].slice(0, 30);
  into.orders = [...(into.orders ?? []), ...(from.orders ?? [])].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 50);
  into.ratings = { ...into.ratings, ...from.ratings };
  if (from.details && !into.details?.completedAt) into.details = { ...from.details, ...into.details };
  const a = into.loyalty, b = from.loyalty;
  if (b && !a) into.loyalty = b;
  else if (a && b) {
    // Spend toward the current card adds up; a full card's worth becomes a gift.
    const threshold = loyaltyGiftPaise();
    let spend = (a.spendPaise ?? 0) + (b.spendPaise ?? 0);
    let gifts = (a.giftsToOpen ?? 0) + (b.giftsToOpen ?? 0);
    while (threshold > 0 && spend >= threshold) { spend -= threshold; gifts++; }
    a.spendPaise = spend;
    a.giftsToOpen = gifts;
    a.totalSpendPaise = (a.totalSpendPaise ?? 0) + (b.totalSpendPaise ?? 0);
    a.rewardsAvailable += b.rewardsAvailable;
    a.rewardsRedeemed += b.rewardsRedeemed;
    a.history = [...a.history, ...b.history].sort((x, y) => x.at.localeCompare(y.at)).slice(-200);
    a.personal = { ...b.personal, ...a.personal };
    a.design ??= b.design;
    if (Date.parse(b.joinedAt) < Date.parse(a.joinedAt)) a.joinedAt = b.joinedAt;
  }
}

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
    case 'like':
    case 'dislike':
      profile.ratings = { ...profile.ratings, [dishSlug]: event === 'like' ? 1 : -1 };
      break;
    case 'unrate':
      if (profile.ratings) delete profile.ratings[dishSlug];
      break;
  }
  return profile;
}

/** Adds a round the guest just ordered to their history. */
export function recordOrder(profile: GuestProfile, order: Omit<PastOrder, 'total'>): GuestProfile {
  const total = order.items.reduce((n, i) => n + i.price * i.quantity, 0);
  profile.orders = [{ ...order, total }, ...(profile.orders ?? [])].slice(0, MAX_ORDERS);
  return profile;
}

/** The guest's last visit's dishes (rounds within 4 h of the newest), merged. */
export function lastVisit(profile: GuestProfile): PastOrder | undefined {
  const orders = profile.orders ?? [];
  if (!orders.length) return undefined;
  const newest = Date.parse(orders[0].at);
  const merged = new Map<string, PastOrder['items'][number]>();
  for (const order of orders) {
    if (newest - Date.parse(order.at) > 4 * 60 * 60 * 1000) break;
    for (const item of order.items) {
      const existing = merged.get(item.id);
      if (existing) existing.quantity += item.quantity;
      else merged.set(item.id, { ...item });
    }
  }
  const items = [...merged.values()];
  return { at: orders[0].at, table: orders[0].table, items, total: items.reduce((n, i) => n + i.price * i.quantity, 0) };
}

/** Dishes from today's orders that have not been rated yet. */
export function toRate(profile: GuestProfile): { slug: string; name: string }[] {
  const visit = lastVisit(profile);
  if (!visit || Date.now() - Date.parse(visit.at) > DAY_MS) return [];
  return visit.items.filter(i => !profile.ratings?.[i.slug]).map(i => ({ slug: i.slug, name: i.name }));
}

const realOrders = (p: GuestProfile) => (p.orders ?? []).filter(o => o.live);

const SPICY = /peri|schezwan|szechuan|chil+i|spicy|hot|jalape|tandoori|masala|kolhapuri|pepper|sriracha|naga|mirchi/i;

/**
 * How strongly the guest likes each dish. Orders count most (4 per plate,
 * fading over ~3 months), then likes, favourites, AI waiter questions and
 * views. A "didn't like" rating knocks a dish out entirely.
 */
export function scores(profile: GuestProfile, now = Date.now()): Map<string, number> {
  const out = new Map<string, number>();
  const add = (slug: string, by: number) => out.set(slug, (out.get(slug) ?? 0) + by);
  for (const [slug, score] of Object.entries(profile.interest)) add(slug, score);
  for (const order of realOrders(profile)) {
    const fade = Math.pow(0.5, (now - Date.parse(order.at)) / (45 * DAY_MS));
    for (const item of order.items) add(item.slug, 4 * Math.min(item.quantity, 3) * fade + 1);
  }
  for (const [slug, rating] of Object.entries(profile.ratings ?? {})) {
    if (rating === 1) add(slug, 6);
    else out.set(slug, -100);
  }
  return out;
}

export interface Taste {
  /** True when everything they have shown interest in is vegetarian. */
  likelyVeg: boolean;
  /** Section names, strongest first. */
  topSections: string[];
  /** 'spicy' / 'mild' once there is enough to go on. */
  spice?: 'spicy' | 'mild';
  /** Average spend per visit in rupees, from app orders. */
  avgSpend?: number;
  /** Dishes they said they didn't like: never suggested. */
  avoid: string[];
  /** Times they have ordered from the app. */
  orderCount: number;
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
  let spicy = 0;
  let mild = 0;
  for (const [slug, score] of scores(profile)) {
    const entry = bySlug.get(slug);
    if (!entry || score <= 0) continue;
    sections.set(entry.section, (sections.get(entry.section) ?? 0) + score);
    if (entry.item.diet === 'veg') veg += score;
    else if (entry.item.diet !== 'unknown') other += score;
    if (SPICY.test(`${entry.item.name} ${entry.item.description ?? ''} ${entry.item.tags.join(' ')}`)) spicy += score;
    else mild += score;
  }
  const visits = new Map<string, number>();
  for (const order of realOrders(profile)) {
    const day = order.at.slice(0, 10);
    visits.set(day, (visits.get(day) ?? 0) + order.total);
  }
  const spend = [...visits.values()];
  return {
    likelyVeg: veg >= 3 && other === 0,
    topSections: [...sections.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name).slice(0, 3),
    spice: spicy + mild < 8 ? undefined : spicy / (spicy + mild) > 0.5 ? 'spicy' : spicy / (spicy + mild) < 0.15 ? 'mild' : undefined,
    avgSpend: spend.length ? Math.round(spend.reduce((a, b) => a + b, 0) / spend.length) : undefined,
    avoid: Object.entries(profile.ratings ?? {}).filter(([, r]) => r === -1).map(([slug]) => slug),
    orderCount: realOrders(profile).length,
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
  const score = scores(profile);
  const avoid = new Set(t.avoid);
  const pick = (slugs: string[]) =>
    slugs.filter(slug => !avoid.has(slug)).map(slug => bySlug.get(slug)?.item).filter((item): item is MenuItem => Boolean(item));

  const favourites = pick(profile.favourites);
  const suits = (item: MenuItem) => fits(item, bySlug.get(slugify(item.name))!.section, profile.details);
  const usual = pick(
    [...score.entries()]
      .filter(([slug, s]) => s >= 2 && !profile.favourites.includes(slug))
      .sort((a, b) => b[1] - a[1])
      .map(([slug]) => slug),
  ).filter(item => item.inStock && suits(item)).slice(0, 6);

  // New dishes from the sections they like, nearest their taste first.
  const seen = new Set(score.keys());
  const candidates: { item: MenuItem; fit: number }[] = [];
  t.topSections.forEach((section, rank) => {
    const category = menu.categories.find(c => c.name === section);
    for (const item of category?.items ?? []) {
      const slug = slugify(item.name);
      if (!item.inStock || seen.has(slug) || !suits(item)) continue;
      if (t.likelyVeg && item.diet !== 'veg') continue;
      let fit = 3 - rank;
      const isSpicy = SPICY.test(`${item.name} ${item.description ?? ''} ${item.tags.join(' ')}`);
      if (t.spice === 'spicy' && isSpicy) fit += 1.5;
      if (t.spice === 'mild' && isSpicy) fit -= 2;
      if (t.avgSpend && item.price > t.avgSpend) fit -= 1;
      candidates.push({ item, fit });
    }
  });
  const tryNew = candidates.sort((a, b) => b.fit - a.fit).slice(0, 6).map(c => c.item);
  return { favourites, usual, tryNew };
}

/** One paragraph the AI waiter can use. No raw ids, nothing sensitive. */
export function describeForWaiter(profile: GuestProfile, menu: Menu): string {
  const bySlug = indexMenu(menu);
  const t = taste(profile, menu);
  const last = lastVisit({ ...profile, orders: realOrders(profile) });
  const names = (slugs: string[]) =>
    slugs.map(slug => bySlug.get(slug)?.item.name).filter(Boolean).slice(0, 6).join(', ');
  const parts = [
    profile.visits > 1 ? `Returning guest (visit ${profile.visits}).` : 'First visit.',
    profile.favourites.length ? `Favourites: ${names(profile.favourites)}.` : null,
    profile.recentlyViewed.length ? `Recently looked at: ${names(profile.recentlyViewed)}.` : null,
    t.topSections.length ? `Most interested in: ${t.topSections.join(', ')}.` : null,
    t.likelyVeg ? 'Seems to prefer vegetarian food (ask before assuming).' : null,
    t.orderCount ? `Has ordered ${t.orderCount} time${t.orderCount > 1 ? 's' : ''} from the app.` : null,
    last ? `Last visit they had: ${last.items.map(i => i.name).slice(0, 6).join(', ')}.` : null,
    profile.ratings && Object.values(profile.ratings).includes(1)
      ? `Liked: ${names(Object.keys(profile.ratings).filter(s => profile.ratings![s] === 1))}.` : null,
    t.avoid.length ? `Did NOT like (never suggest): ${names(t.avoid)}.` : null,
    t.spice === 'spicy' ? 'Enjoys spicy food.' : t.spice === 'mild' ? 'Tends to pick mild dishes.' : null,
  ];
  return `What we know about this guest from this phone: ${parts.filter(Boolean).join(' ')} Use this to tailor suggestions, mixing in something new they haven't tried. Don't recite it back to them or mention that you track it unless they ask.`;
}
