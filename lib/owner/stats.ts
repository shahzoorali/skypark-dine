import { allSessions, archiveClosed, everySession } from '@/lib/orders/store';
import { getMenu } from '@/lib/petpooja';
import { slugify } from '@/lib/photos';
import { guestStore } from '@/lib/guests';
import { reviews, type Review } from '@/lib/reviews';
import { loadOrderingMode, orderingMode } from '@/lib/orders';
import type { TableSession } from '@/lib/orders/types';
import { allChats, chatStats } from '@/lib/chats';
import { isTest, summary } from '@/lib/owner/orders';

/** Start of "today" in IST, as a timestamp. The café runs on Hyderabad time. */
function istDayStart(daysAgo = 0): number {
  const now = Date.now() + 330 * 60 * 1000;
  const day = Math.floor(now / 86_400_000) * 86_400_000;
  return day - 330 * 60 * 1000 - daysAgo * 86_400_000;
}

const liveKot = (status: string) => status === 'accepted' || status === 'sent';

export interface LiveTable {
  id: string;
  table: string;
  openedAt: string;
  status: TableSession['status'];
  test: boolean;
  ordered: number;
  waiting: number;
  /** Rounds the kitchen never got. */
  problems: number;
  /** Open so long that it was probably never closed on the till. */
  stale: boolean;
  billTotal?: number;
  paid: number;
  rounds: { status: string; reason?: string; items: { name: string; quantity: number; notes?: string }[]; source: string; createdAt: string }[];
}

export interface DashboardData {
  mode: ReturnType<typeof orderingMode>;
  /** Test tables left out of the figures (live), or true when the figures are test orders (test mode). */
  testing: boolean;
  today: {
    revenue: number;
    /** Paid by this time yesterday. */
    revenueYesterday: number;
    payments: number;
    tablesServed: number;
    rounds: number;
    itemsSold: number;
    averageBill: number;
    rejected: number;
  };
  /** tables: those that paid in the app that day. */
  week: { day: string; revenue: number; tables: number }[];
  openTables: LiveTable[];
  /** Table visits in the last 7 days with a payment problem. Kitchen problems matter only while the guests are there. */
  issues: { id: string; table: string; openedAt: string; text: string }[];
  topDishes: { name: string; quantity: number; revenue: number }[];
  ai: ReturnType<typeof chatStats>;
  /** Undefined when the menu could not be read. */
  menu?: { total: number; soldOut: { name: string; section: string }[] };
  guests: {
    total: number;
    returning: number;
    newToday: number;
    seenToday: number;
    loyaltyMembers: number;
    rewardsWaiting: number;
    rewardsRedeemed: number;
    mostLiked: { name: string; count: number }[];
    mostViewed: { name: string; score: number }[];
  };
  reviews: {
    pending: (Review & { dishName: string })[];
    recent: (Review & { dishName: string })[];
    average?: number;
    count: number;
  };
}

const STALE_MS = 8 * 60 * 60 * 1000;

/** Tables that need someone come first: kitchen problems, bill requests, waiting rounds. */
const urgency = (t: LiveTable) => (t.stale ? 5 : t.problems && t.status === 'open' ? 0 : t.status === 'bill_requested' ? 1 : t.waiting ? 2 : t.status === 'billed' ? 3 : 4);

function toLive(sessions: TableSession[]): LiveTable[] {
  return sessions
    .filter(s => s.status !== 'closed')
    .map(s => ({
      id: s.id,
      table: s.table,
      openedAt: s.openedAt,
      status: s.status,
      test: isTest(s),
      ordered: s.kots.filter(k => liveKot(k.status)).flatMap(k => k.items).reduce((n, i) => n + i.price * i.quantity, 0),
      waiting: s.kots.filter(k => k.status === 'sent' || k.status === 'sending').length,
      problems: s.kots.filter(k => k.status === 'rejected' || k.status === 'failed').length,
      stale: Date.now() - Date.parse(s.kots.at(-1)?.createdAt ?? s.openedAt) > STALE_MS,
      billTotal: s.bill?.total,
      paid: (s.payments ?? []).filter(p => p.status === 'paid').reduce((n, p) => n + p.amount, 0) / 100,
      rounds: s.kots.map(k => ({
        status: k.status, reason: k.reason, source: k.source, createdAt: k.createdAt,
        items: k.items.map(i => ({ name: i.name, quantity: i.quantity, notes: i.notes })),
      })),
    }))
    .sort((a, b) => urgency(a) - urgency(b) || Number(a.table) - Number(b.table) || a.table.localeCompare(b.table));
}

/** Open tables only: one read, no menu or guests, so it keeps working when they don't. */
export async function liveTables(): Promise<LiveTable[]> {
  return toLive(await allSessions());
}

export async function dashboardData(): Promise<DashboardData> {
  await loadOrderingMode();
  const [everything, menu, profiles, allReviews, chats] = await Promise.all([
    archiveClosed().catch(() => 0).then(() => everySession()),
    getMenu().catch(() => undefined), // PetPooja down must not take the dashboard with it
    guestStore.all(),
    reviews.listAll(),
    allChats(),
  ]);
  // Test orders are not sales: they count only while ordering is in test mode.
  const testing = orderingMode() === 'mock';
  const sessions = testing ? everything : everything.filter(s => !isTest(s));

  const nameOf = new Map<string, string>();
  const soldOut: { name: string; section: string }[] = [];
  let total = 0;
  for (const category of menu?.categories ?? []) {
    for (const item of category.items) {
      total += 1;
      nameOf.set(slugify(item.name), item.name);
      if (!item.inStock) soldOut.push({ name: item.name, section: category.name });
    }
  }
  const dishName = (slug: string) => nameOf.get(slug) ?? slug.replace(/-/g, ' ');

  // Money: what guests paid in the app. Bills paid at the counter live in PetPooja.
  const paidIn = (from: number, to: number) =>
    sessions.flatMap(s => (s.payments ?? []).filter(p => p.status === 'paid' && p.paidAt && Date.parse(p.paidAt) >= from && Date.parse(p.paidAt) < to));

  const start = istDayStart();
  const todayPaid = paidIn(start, Infinity);
  const revenue = todayPaid.reduce((n, p) => n + p.amount, 0) / 100;
  // By when it happened, not when the table opened: a table can sit past midnight.
  const billed = sessions.filter(s => s.bill && Date.parse(s.bill.receivedAt) >= start);
  const isToday = (k: { createdAt: string }) => Date.parse(k.createdAt) >= start;
  const kotsToday = sessions.flatMap(s => s.kots.filter(isToday));

  const dishes = new Map<string, { name: string; quantity: number; revenue: number }>();
  for (const kot of kotsToday.filter(k => liveKot(k.status))) {
    for (const item of kot.items) {
      const d = dishes.get(item.id) ?? { name: item.name, quantity: 0, revenue: 0 };
      d.quantity += item.quantity;
      d.revenue += item.quantity * item.price;
      dishes.set(item.id, d);
    }
  }

  const week = Array.from({ length: 7 }, (_, i) => {
    const from = istDayStart(6 - i);
    const to = from + 86_400_000;
    const label = new Date(from + 330 * 60 * 1000).toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' });
    return {
      day: label,
      revenue: paidIn(from, to).reduce((n, p) => n + p.amount, 0) / 100,
      tables: sessions.filter(s => s.payments?.some(p => p.status === 'paid' && p.paidAt && Date.parse(p.paidAt) >= from && Date.parse(p.paidAt) < to)).length,
    };
  });

  const issues = sessions
    .filter(s => Date.parse(s.openedAt) > Date.now() - 7 * 86_400_000)
    .map(s => summary(s))
    .filter(r => r.money.length && (r.status === 'closed' || r.status === 'paid'))
    .sort((a, b) => b.openedAt.localeCompare(a.openedAt))
    .map(r => ({ id: r.id, table: r.table, openedAt: r.openedAt, text: r.money.join('. ') }));

  // Guests
  const likes = new Map<string, number>();
  const views = new Map<string, number>();
  for (const p of profiles) {
    for (const slug of p.favourites) likes.set(slug, (likes.get(slug) ?? 0) + 1);
    for (const [slug, score] of Object.entries(p.interest)) views.set(slug, (views.get(slug) ?? 0) + score);
  }
  const top = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);

  const withName = (r: Review) => ({ ...r, dishName: dishName(r.dishSlug) });
  const approved = allReviews.filter(r => r.status === 'approved');

  return {
    mode: orderingMode(),
    testing,
    today: {
      revenue,
      revenueYesterday: paidIn(start - 86_400_000, Date.now() - 86_400_000).reduce((n, p) => n + p.amount, 0) / 100,
      payments: todayPaid.length,
      tablesServed: sessions.filter(s => s.kots.some(k => isToday(k) && liveKot(k.status))).length,
      rounds: kotsToday.filter(k => liveKot(k.status)).length,
      itemsSold: [...dishes.values()].reduce((n, d) => n + d.quantity, 0),
      averageBill: billed.length ? Math.round(billed.reduce((n, s) => n + s.bill!.total, 0) / billed.length) : 0,
      rejected: kotsToday.filter(k => k.status === 'rejected' || k.status === 'failed').length,
    },
    week,
    openTables: toLive(everything),
    issues,
    ai: chatStats(chats.filter(c => Date.parse(c.updatedAt) > Date.now() - 7 * 86_400_000)),
    topDishes: [...dishes.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 10),
    menu: menu && { total, soldOut },
    guests: {
      total: profiles.length,
      returning: profiles.filter(p => p.visits > 1).length,
      newToday: profiles.filter(p => Date.parse(p.createdAt) >= start).length,
      seenToday: profiles.filter(p => Date.parse(p.lastSeenAt) >= start).length,
      loyaltyMembers: profiles.filter(p => p.loyalty).length,
      rewardsWaiting: profiles.reduce((n, p) => n + (p.loyalty?.rewardsAvailable ?? 0), 0),
      rewardsRedeemed: profiles.reduce((n, p) => n + (p.loyalty?.rewardsRedeemed ?? 0), 0),
      mostLiked: top(likes).map(([slug, count]) => ({ name: dishName(slug), count })),
      mostViewed: top(views).map(([slug, score]) => ({ name: dishName(slug), score })),
    },
    reviews: {
      pending: allReviews.filter(r => r.status === 'pending').map(withName),
      recent: approved.slice(0, 10).map(withName),
      average: approved.length ? Math.round((approved.reduce((n, r) => n + r.rating, 0) / approved.length) * 10) / 10 : undefined,
      count: approved.length,
    },
  };
}

/** Every review with its dish name, newest first. */
export async function reviewList() {
  const [all, menu] = await Promise.all([reviews.listAll(), getMenu().catch(() => undefined)]);
  const names = new Map(menu?.categories.flatMap(c => c.items.map(i => [slugify(i.name), i.name] as const)) ?? []);
  return all.map(r => ({ ...r, dishName: names.get(r.dishSlug) ?? r.dishSlug.replace(/-/g, ' ') }));
}
