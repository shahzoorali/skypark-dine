import { randomUUID } from 'node:crypto';
import { giftThresholdPaise } from '@/config/loyalty';
import { fits } from '@/lib/foodFit';
import { guestStore, type GuestProfile } from '@/lib/guests';
import type { Menu } from '@/lib/menu';
import { orderingMode } from '@/lib/orderingMode';
import { allSessions, sessionById } from '@/lib/orders/store';
import type { TableSession } from '@/lib/orders/types';
import { slugify } from '@/lib/photos';
import { isComplete } from '@/lib/profileCore';

/**
 * Member profiles: what we know about loyalty card holders, to bring them back.
 *
 * Only for members, and only after they say yes to "know me better". Visits come
 * from the app alone: scanning a table's QR while signed in, ordering, or paying.
 * An order counts even when the bill is settled at the counter. Test-mode visits
 * are kept but marked, and never count towards habits.
 *
 * Food needs ("Low sugar") are saved one by one, each with its own yes. Never an
 * illness, and never used in messages.
 */

export const NEEDS = ['Low sugar', 'Low salt', 'Less oil', 'Low carb', 'High protein', 'Light meals', 'No caffeine', 'No onion or garlic'] as const;
export const COMPANY = { alone: 'On my own', partner: 'Partner', family: 'Family', friends: 'Friends', work: 'Work' } as const;
export type Company = keyof typeof COMPANY;

export interface VisitItem { slug: string; name: string; quantity: number }
export interface Visit {
  id: string;
  at: string;
  table: string;
  via: 'scan' | 'order' | 'paid';
  /** The table's visit in lib/orders, once anyone there orders. */
  sessionId?: string;
  /** The table has finished: nothing more to copy from it. */
  done?: boolean;
  /** Made while ordering was in test mode. */
  test?: boolean;
  /** Everything the table had, including what staff added at the till. */
  items?: VisitItem[];
  /** The dishes this member said were theirs (slugs). */
  mine?: string[];
  company?: Company;
  /** Rupees: the table's bill, and what this member paid in the app. */
  bill?: number;
  paid?: number;
}

export interface MemberData {
  consent?: { yes: boolean; at: string };
  visits?: Visit[];
  needs?: { need: string; at: string }[];
  /** Food needs they said not to remember: never offered again. */
  needsNo?: string[];
  /** Small questions the waiter has asked, and when. */
  asked?: Record<string, string>;
  /** Table visits they deleted, so nothing puts them back. */
  forgot?: string[];
  /** Times a manager got in touch. */
  contacts?: { at: string; by: string; reason: string }[];
}

const MAX_VISITS = 60;
const MAX_ITEMS = 25;
const HOUR = 3600_000;
const DAY = 24 * HOUR;
/** Two signals at one table within this long are one visit. */
const SAME_VISIT_MS = 6 * HOUR;

export const isMember = (p: GuestProfile | undefined): boolean => Boolean(p?.account && p.loyalty && isComplete(p.details));
export type KnowState = 'none' | 'ask' | 'on' | 'off';
export function knowState(p: GuestProfile | undefined): KnowState {
  if (!isMember(p)) return 'none';
  const c = p!.member?.consent;
  return c ? (c.yes ? 'on' : 'off') : 'ask';
}

/** One yes covers visits, habits and the waiter's memory. No wipes them. */
export function setKnow(p: GuestProfile, yes: boolean) {
  const at = new Date().toISOString();
  p.member = yes ? { ...p.member, consent: { yes, at } } : { consent: { yes, at }, contacts: p.member?.contacts };
  p.memory = { consent: { yes, at }, facts: yes ? p.memory?.facts ?? [] : [] };
}

// ── Recording visits ──

function itemsOf(s: TableSession): VisitItem[] {
  const lines = s.bill?.items?.length ? s.bill.items : s.kots.filter(k => k.status === 'accepted' || k.status === 'sent').flatMap(k => k.items);
  const out = new Map<string, VisitItem>();
  for (const l of lines) {
    const slug = slugify(l.name);
    const seen = out.get(slug);
    if (seen) seen.quantity += l.quantity;
    else out.set(slug, { slug, name: l.name, quantity: l.quantity });
  }
  return [...out.values()].slice(0, MAX_ITEMS);
}

const findVisit = (m: MemberData, table: string, at: number, sessionId?: string) =>
  (sessionId ? m.visits?.find(v => v.sessionId === sessionId) : undefined)
  ?? m.visits?.find(v => v.table === table && (!sessionId || !v.sessionId) && Math.abs(at - Date.parse(v.at)) < SAME_VISIT_MS);

/** Copies what the table has so far onto the visit. */
function fill(v: Visit, s: TableSession, guestId: string) {
  v.sessionId = s.id;
  v.test = (s.mode ?? orderingMode()) !== 'live' || undefined;
  v.items = itemsOf(s);
  v.bill = s.bill?.total;
  const paid = (s.payments ?? []).filter(p => p.status === 'paid' && p.guestId === guestId).reduce((n, p) => n + p.amount, 0) / 100;
  v.paid = paid || undefined;
  if (paid) v.via = 'paid';
  if (s.status === 'closed' || s.status === 'paid') v.done = true;
}

/** Notes that this member is (or, with `at`, was) at a table. Does nothing without their yes. */
export async function noteVisit(guestId: string | undefined, via: Visit['via'], table: string, session?: TableSession, at?: string): Promise<void> {
  if (!guestId) return;
  try {
    const p = await guestStore.get(guestId);
    if (knowState(p) !== 'on') return;
    const now = Date.now();
    if (via === 'scan' && !session && findVisit(p!.member!, table, now)) return; // nothing new to write
    await guestStore.update(guestId, g => {
      if (knowState(g) !== 'on') return;
      const m = g.member!;
      if (session && m.forgot?.includes(session.id)) return;
      // A table left open for hours: go by when this member was there.
      let v = findVisit(m, table, session ? Date.parse(session.openedAt) : now, session?.id) ?? (at ? undefined : findVisit(m, table, now, session?.id));
      if (!v) {
        v = { id: randomUUID().slice(0, 8), at: at ?? new Date(now).toISOString(), table, via, test: orderingMode() === 'mock' || undefined };
        m.visits = [v, ...(m.visits ?? [])].slice(0, MAX_VISITS);
      }
      if (v.via === 'scan') v.via = via;
      if (session) fill(v, session, guestId);
    });
  } catch (error) {
    console.error('[member] could not note a visit', error);
  }
}

/** Right after their yes: today's visit, if this member already ordered or paid (the question comes after paying). */
export async function noteEarlierToday(p: GuestProfile): Promise<void> {
  const since = Date.now() - 12 * HOUR;
  for (const s of await allSessions()) {
    const ordered = p.orders?.find(o => o.table === s.table && Date.parse(o.at) > since
      && Date.parse(o.at) >= Date.parse(s.openedAt) - 60_000 && Date.parse(o.at) <= Date.parse(s.closedAt ?? new Date().toISOString()) + 60_000);
    const paid = s.payments?.find(x => x.status === 'paid' && x.guestId === p.id && Date.parse(x.paidAt ?? '') > since);
    if (ordered || paid) await noteVisit(p.id, paid ? 'paid' : 'order', s.table, s, ordered?.at ?? paid!.paidAt);
  }
}

export function forgetVisit(p: GuestProfile, id: unknown) {
  const m = p.member!;
  const visit = m.visits?.find(v => v.id === id);
  if (!visit) return;
  m.visits = m.visits!.filter(v => v !== visit);
  if (visit.sessionId) m.forgot = [visit.sessionId, ...(m.forgot ?? [])].slice(0, 20);
}

/** Brings unfinished visits up to date with their tables (bill, dishes added by staff, payment). */
export async function syncVisits(p: GuestProfile, shared?: TableSession[]): Promise<GuestProfile> {
  const open = (p.member?.visits ?? []).filter(v => v.sessionId && !v.done);
  if (!open.length) return p;
  const current = shared ?? await allSessions();
  const found = new Map<string, TableSession | undefined>();
  for (const v of open) found.set(v.sessionId!, current.find(s => s.id === v.sessionId) ?? await sessionById(v.sessionId!));
  let changed = false;
  const apply = (g: GuestProfile) => {
    changed = false;
    for (const v of g.member?.visits ?? []) {
      if (!v.sessionId || v.done || !found.has(v.sessionId)) continue;
      const before = JSON.stringify(v);
      const s = found.get(v.sessionId);
      if (s) fill(v, s, g.id);
      else if (Date.now() - Date.parse(v.at) > 3 * DAY) v.done = true;
      if (JSON.stringify(v) !== before) changed = true;
    }
  };
  apply(structuredClone(p));
  if (!changed) return p;
  return (await guestStore.update(p.id, g => { apply(g); return structuredClone(g); })) ?? p;
}

/**
 * The visit that just ended, for "which were yours?" on the thank-you page. If a
 * friend's phone did the ordering, the member's own scan or payment ties them to it.
 */
export async function finishedVisit(p: GuestProfile, table: string, openedAt: string): Promise<Visit | undefined> {
  if (knowState(p) !== 'on') return;
  const s = (await allSessions()).find(x => x.table === table && x.openedAt === openedAt);
  if (!s) return;
  if (!findVisit(p.member!, table, Date.parse(s.openedAt), s.id) && !s.payments?.some(x => x.guestId === p.id)) return;
  await noteVisit(p.id, 'scan', table, s);
  return (await guestStore.get(p.id))?.member?.visits?.find(v => v.sessionId === s.id);
}

// ── Working out habits ──

export type Stage = 'none' | 'new' | 'regular' | 'slipping' | 'lost';
export const STAGE: Record<Stage, string> = { none: 'No visits yet', new: 'New', regular: 'Regular', slipping: 'Slipping', lost: 'Lost' };

export interface Insight {
  stage: Stage;
  visits: number;
  lastVisit?: string;
  daysSince?: number;
  /** Usual days between visits, from three visits on. */
  rhythm?: number;
  weekday?: string;
  time?: string;
  table?: string;
  company?: Company;
  /** Dishes had on two or more visits, most often first. */
  usual: VisitItem[];
  /** Average bill of the table, and all they have paid in the app (rupees). */
  avgBill?: number;
  paid: number;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** The cafe's day runs to 5 am, so 2 am on Saturday is still Friday night. */
const cafeDay = (iso: string) => Math.floor((Date.parse(iso) + 0.5 * HOUR) / DAY);
const timeOf = (iso: string) => {
  const h = new Date(Date.parse(iso) + 5.5 * HOUR).getUTCHours();
  return h < 5 ? 'late night' : h < 12 ? 'morning' : h < 16 ? 'afternoon' : h < 20 ? 'evening' : 'night';
};

/** What comes up in at least half of the list (and at least twice). */
function mostly<T extends string>(list: (T | undefined)[]): T | undefined {
  const known = list.filter((x): x is T => Boolean(x));
  const count = new Map<T, number>();
  for (const x of known) count.set(x, (count.get(x) ?? 0) + 1);
  const top = [...count].sort((a, b) => b[1] - a[1])[0];
  return top && top[1] >= 2 && top[1] * 2 >= known.length ? top[0] : undefined;
}

export function insight(p: GuestProfile, now = Date.now()): Insight {
  const visits = (p.member?.visits ?? []).filter(v => !v.test);
  const days = [...new Set(visits.map(v => cafeDay(v.at)))].sort((a, b) => a - b);
  const base = { visits: days.length, paid: Math.round(visits.reduce((n, v) => n + (v.paid ?? 0), 0)) };
  if (!days.length) return { ...base, stage: 'none', usual: [] };

  const daysSince = cafeDay(new Date(now).toISOString()) - days.at(-1)!;
  const gaps = days.slice(1).map((d, i) => d - days[i]).slice(-8).sort((a, b) => a - b);
  const mid = gaps.length >> 1;
  const rhythm = gaps.length >= 2 ? Math.max(1, Math.round(gaps.length % 2 ? gaps[mid] : (gaps[mid - 1] + gaps[mid]) / 2)) : undefined;
  const late = rhythm ? Math.max(rhythm * 1.5, rhythm + 3) : 30;
  const gone = rhythm ? Math.max(rhythm * 3, 60) : 90;
  const stage: Stage = daysSince > gone ? 'lost' : daysSince > late ? 'slipping' : rhythm ? 'regular' : 'new';

  // Dishes per visit: theirs if they told us, or everything when they came alone.
  // A shared table we know nothing about says little, so it doesn't count.
  const had = new Map<string, { item: VisitItem; visits: number }>();
  for (const v of visits) {
    const own = v.mine ? (v.items ?? []).filter(i => v.mine!.includes(i.slug)) : v.company === 'alone' ? v.items ?? [] : [];
    for (const item of own) {
      const e = had.get(item.slug);
      if (e) e.visits++; else had.set(item.slug, { item, visits: 1 });
    }
  }
  const disliked = p.ratings ?? {};
  const bills = visits.map(v => v.bill).filter((b): b is number => Boolean(b));
  return {
    ...base, stage, daysSince, rhythm,
    lastVisit: visits.map(v => v.at).sort().at(-1),
    weekday: days.length >= 3 ? mostly(days.map(d => DAYS[(d + 4) % 7])) : undefined,
    time: mostly(visits.map(v => timeOf(v.at))),
    table: mostly(visits.map(v => v.table)),
    company: mostly(visits.map(v => v.company)),
    usual: [...had.values()].filter(e => e.visits >= 2 && disliked[e.item.slug] !== -1).sort((a, b) => b.visits - a.visits).map(e => e.item).slice(0, 5),
    avgBill: bills.length ? Math.round(bills.reduce((a, b) => a + b, 0) / bills.length) : undefined,
  };
}

/** Their usual, if it is on today's menu and fits their diet and allergies. */
function usualNow(p: GuestProfile, i: Insight, menu: Menu): string | undefined {
  for (const u of i.usual) {
    for (const c of menu.categories) {
      const item = c.items.find(x => slugify(x.name) === u.slug);
      if (item?.inStock && fits(item, c.name, p.details)) return item.name;
    }
  }
}

/** The waiter's opening line for a member who comes back. */
export function hello(p: GuestProfile, menu: Menu): string | undefined {
  if (knowState(p) !== 'on') return;
  const i = insight(p), name = p.details?.firstName;
  // Only today's scan so far: this is their first visit we know of.
  if (!name || i.visits < 1 || (i.visits === 1 && i.daysSince === 0)) return;
  // We can't tell whether a dish meets a food need, so then no dish is named.
  const usual = p.member?.needs?.length ? undefined : usualNow(p, i, menu);
  return usual ? `Welcome back, ${name}. The usual ${usual}, or something new?` : `Welcome back, ${name}. What are you in the mood for today?`;
}

// ── For the AI waiter ──

const QUESTIONS: { key: string; ask: string }[] = [
  { key: 'company', ask: 'who is joining them today' },
  { key: 'love', ask: 'which dish or flavour they always enjoy' },
  { key: 'drink', ask: 'what they like to drink with food' },
  { key: 'avoid', ask: 'if there is any ingredient they would rather avoid' },
  { key: 'occasion', ask: 'if they are celebrating anything' },
  { key: 'spice', ask: 'how spicy they like their food' },
];

/** One small thing to ask on this visit, or nothing if one was asked in the last 12 hours. */
export function nextQuestion(p: GuestProfile, now = Date.now()): { key: string; ask: string } | undefined {
  if (knowState(p) !== 'on') return;
  const asked = p.member?.asked ?? {};
  if (Object.values(asked).some(t => now - Date.parse(t) < 12 * HOUR)) return;
  const company = insight(p, now).company;
  return QUESTIONS.find(q => !(q.key === 'company' && company) && !(asked[q.key] && now - Date.parse(asked[q.key]) < 120 * DAY));
}

/** Habits and food needs for the waiter's prompt. */
export function describeMember(p: GuestProfile, menu: Menu): string | null {
  if (knowState(p) !== 'on') return null;
  const i = insight(p);
  const usual = usualNow(p, i, menu);
  const needs = p.member?.needs?.map(n => n.need).join(', ');
  const lines = [
    i.visits > 1 ? `A loyalty member; this is about visit ${i.visits}.` : 'A loyalty member.',
    i.weekday || i.time ? `Usually comes ${[i.weekday && `on ${i.weekday}s`, i.time && `in the ${i.time}`].filter(Boolean).join(', ')}.` : null,
    i.company ? `Usually comes ${i.company === 'alone' ? 'alone' : i.company === 'work' ? 'with people from work' : `with ${i.company}`}. Don't assume it today.` : null,
    usual ? `Their usual: ${usual}. ${needs ? 'Mention it only if it clearly suits their food needs below, whatever the taste notes say.' : 'Offer it, or something new in the same spirit.'}` : null,
    needs ? `Food needs they asked us to remember: ${needs}. These come before their usual and their taste: don't suggest dishes that clearly go against them (for low sugar: no cakes, pies, shakes or sweet drinks unless they ask for one by name). If nothing on the menu fits, say so kindly and offer the closest. Don't bring the need up each time.` : null,
  ];
  return lines.filter(Boolean).join(' ');
}

export const cleanNeed = (v: unknown) => NEEDS.find(n => n === v);

const HEALTH = /\b(pregnan\w*|diabet\w*|cancer|cholesterol|thyroid|pcos|pcod|kidney|liver|heart|blood|pressure|bp|hypertens\w*|asthma|ulcer|acidity|reflux|gastri\w*|ibs|celiac|coeliac|epilep\w*|depress\w*|anxiety|medic\w*|doctor|surgery|illness|disease|sick|allerg\w*|intoleran\w*|condition|health\w*|diagnos\w*|therapy|recover\w*)\b/i;
const NEED_WORDS: Record<(typeof NEEDS)[number], RegExp> = {
  'Low sugar': /sugar|sweet/i, 'Low salt': /salt|sodium/i, 'Less oil': /oil|fried|greas/i, 'Low carb': /carb/i, 'High protein': /protein/i,
  'Light meals': /light/i, 'No caffeine': /caffein|coffee|tea\b/i, 'No onion or garlic': /onion|garlic/i,
};
/** Whatever the model decides, a remembered fact never holds an illness, nor a food need they haven't agreed to. */
export const safeFact = (text: string, heard: unknown): boolean =>
  !HEALTH.test(text) && !(Array.isArray(heard) && heard.some(n => { const need = cleanNeed(n); return need && NEED_WORDS[need].test(text); }));

/** Food needs heard in a chat that are worth asking about. */
export function needsToOffer(p: GuestProfile, heard: unknown): string[] {
  if (knowState(p) !== 'on' || !Array.isArray(heard)) return [];
  const known = new Set([...(p.member?.needs ?? []).map(n => n.need), ...(p.member?.needsNo ?? [])]);
  return [...new Set(heard.map(cleanNeed).filter((n): n is (typeof NEEDS)[number] => Boolean(n) && !known.has(n!)))].slice(0, 1);
}

export function setNeed(p: GuestProfile, need: string, yes: boolean) {
  const m = p.member!;
  m.needs = (m.needs ?? []).filter(n => n.need !== need);
  m.needsNo = (m.needsNo ?? []).filter(n => n !== need);
  if (yes) m.needs.push({ need, at: new Date().toISOString() });
  else m.needsNo.push(need);
}

// ── Bringing members back ──

export const CONTACTS_PER_30_DAYS = 2;
/** Leave them be for a week after a message. */
export const justContacted = (p: GuestProfile, now = Date.now()) => (p.member?.contacts ?? []).some(c => now - Date.parse(c.at) < 7 * DAY);
export const recentContacts = (p: GuestProfile, now = Date.now()) => (p.member?.contacts ?? []).filter(c => now - Date.parse(c.at) < 30 * DAY);

/** Did they visit within 30 days of the last time we got in touch? Undefined if never contacted. */
export function cameBack(p: GuestProfile): boolean | undefined {
  const c = p.member?.contacts?.at(-1);
  if (!c) return;
  const at = Date.parse(c.at);
  return (p.member?.visits ?? []).some(v => !v.test && Date.parse(v.at) > at && Date.parse(v.at) < at + 30 * DAY);
}

function daysUntil(d: { day: number; month: number }, now: number): number {
  const t = new Date(now + 5.5 * HOUR);
  const today = Date.UTC(2001, t.getUTCMonth(), t.getUTCDate());
  return Math.round(((Date.UTC(2001, d.month - 1, d.day) - today) / DAY + 365) % 365);
}

export interface Reason { key: 'gift' | 'reward' | 'birthday' | 'anniversary' | 'close' | 'late' | 'second'; why: string; message: string }

/**
 * The best reason to get in touch today, with a message to send by hand. It never
 * says they haven't visited (they may have come without scanning), never mentions
 * food needs, and promises nothing the cafe hasn't already agreed to give.
 */
export function bringBack(p: GuestProfile, now = Date.now()): Reason | undefined {
  const i = insight(p, now), card = p.loyalty, d = p.details;
  if (!card || !d) return;
  const hi = `Hi ${d.firstName}, this is Skypark Cafe.`;
  const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
  const quiet = i.daysSince === undefined || i.daysSince >= 7;
  const soon = (['birthday', 'anniversary'] as const).map(k => ({ k, in: d[k] ? daysUntil(d[k], now) : 999 })).sort((a, b) => a.in - b.in)[0];
  if (soon.in <= 7) {
    return { key: soon.k, why: `${soon.k === 'birthday' ? 'Birthday' : 'Anniversary'} ${soon.in === 0 ? 'today' : `in ${soon.in} day${soon.in > 1 ? 's' : ''}`}`, message: `${hi} Happy ${soon.k}${soon.in ? ' in advance' : ''}! We would love to celebrate it with you.` };
  }
  if (quiet && card.rewardsAvailable > 0) return { key: 'reward', why: 'Has a reward to use', message: `${hi} Your loyalty reward is ready. Show your card to our staff to use it on your next visit.` };
  if (quiet && (card.giftsToOpen ?? 0) > 0) return { key: 'gift', why: 'Has a gift to open', message: `${hi} You filled your loyalty card! Open it in the app to scratch your gift.` };
  const left = Math.ceil((giftThresholdPaise - (card.spendPaise ?? 0)) / 100);
  if (quiet && (card.spendPaise ?? 0) > 0 && left <= 1000) return { key: 'close', why: `${rupees(left)} from a gift`, message: `${hi} You are only ${rupees(left)} away from your loyalty gift.` };
  // Not a dish that may go against a food need; the message just leaves it out.
  const usual = p.member?.needs?.length ? undefined : i.usual[0]?.name;
  if (i.stage === 'slipping' || i.stage === 'lost') {
    return { key: 'late', why: i.rhythm ? `Usually comes every ${i.rhythm} day${i.rhythm > 1 ? 's' : ''}, last came ${i.daysSince} days ago` : `Last came ${i.daysSince} days ago`, message: `${hi} ${usual ? `Your usual ${usual} is waiting` : 'Your table is waiting'}${i.weekday ? `, this ${i.weekday} or any day you like` : ' whenever you are free'}.` };
  }
  if (i.visits === 1 && i.daysSince! >= 7) return { key: 'second', why: 'Came once, not since', message: `${hi} Thank you for joining our loyalty card. ${(card.spendPaise ?? 0) > 0 ? `${rupees(left)} more unlocks your gift.` : 'Pay in the app on your next visit and your cups start filling.'}` };
}
