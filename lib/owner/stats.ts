import { allSessions, archiveClosed, everySession } from '@/lib/orders/store';
import { getMenu } from '@/lib/petpooja';
import { slugify } from '@/lib/photos';
import { guestStore } from '@/lib/guests';
import { reviews, type Review } from '@/lib/reviews';
import { loadOrderingMode, orderingMode } from '@/lib/orders';
import type { TableSession } from '@/lib/orders/types';

/** Start of "today" in IST, as a timestamp. The café runs on Hyderabad time. */
function istDayStart(daysAgo = 0): number {
  const now = Date.now() + 330 * 60 * 1000;
  const day = Math.floor(now / 86_400_000) * 86_400_000;
  return day - 330 * 60 * 1000 - daysAgo * 86_400_000;
}

const liveKot = (status: string) => status === 'accepted' || status === 'sent';

export interface DashboardData {
  mode: ReturnType<typeof orderingMode>;
  today: {
    revenue: number;
    payments: number;
    tablesServed: number;
    rounds: number;
    itemsSold: number;
    averageBill: number;
    rejected: number;
  };
  week: { day: string; revenue: number; tables: number }[];
  openTables: {
    id: string;
    table: string;
    openedAt: string;
    status: TableSession['status'];
    ordered: number;
    waiting: number;
    billTotal?: number;
    paid: number;
    rounds: { status: string; items: string; source: string; createdAt: string }[];
  }[];
  topDishes: { name: string; quantity: number; revenue: number }[];
  menu: { total: number; soldOut: { name: string; section: string }[] };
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

/** `history: false` (live tables page, polled every 30 s) skips reading finished tables: open ones only. */
export async function dashboardData({ history = true } = {}): Promise<DashboardData> {
  await loadOrderingMode();
  const [sessions, menu, profiles, allReviews] = await Promise.all([
    history ? archiveClosed().catch(() => 0).then(() => everySession()) : allSessions(),
    getMenu(),
    guestStore.all(),
    reviews.listAll(),
  ]);

  const nameOf = new Map<string, string>();
  const soldOut: { name: string; section: string }[] = [];
  let total = 0;
  for (const category of menu.categories) {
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
  const todaySessions = sessions.filter(s => Date.parse(s.openedAt) >= start);
  const todayPaid = paidIn(start, Infinity);
  const revenue = todayPaid.reduce((n, p) => n + p.amount, 0) / 100;
  const billed = todaySessions.filter(s => s.bill);
  const kotsToday = todaySessions.flatMap(s => s.kots);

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
      tables: sessions.filter(s => Date.parse(s.openedAt) >= from && Date.parse(s.openedAt) < to).length,
    };
  });

  const openTables = sessions
    .filter(s => s.status !== 'closed')
    .sort((a, b) => Number(a.table) - Number(b.table) || a.table.localeCompare(b.table))
    .map(s => ({
      id: s.id,
      table: s.table,
      openedAt: s.openedAt,
      status: s.status,
      ordered: s.kots.filter(k => liveKot(k.status)).flatMap(k => k.items).reduce((n, i) => n + i.price * i.quantity, 0),
      waiting: s.kots.filter(k => k.status === 'sent' || k.status === 'sending').length,
      billTotal: s.bill?.total,
      paid: (s.payments ?? []).filter(p => p.status === 'paid').reduce((n, p) => n + p.amount, 0) / 100,
      rounds: s.kots.map(k => ({
        status: k.status,
        source: k.source,
        createdAt: k.createdAt,
        items: k.items.map(i => `${i.quantity}× ${i.name}`).join(', '),
      })),
    }));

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
    today: {
      revenue,
      payments: todayPaid.length,
      tablesServed: todaySessions.filter(s => s.kots.some(k => liveKot(k.status))).length,
      rounds: kotsToday.filter(k => liveKot(k.status)).length,
      itemsSold: [...dishes.values()].reduce((n, d) => n + d.quantity, 0),
      averageBill: billed.length ? Math.round(billed.reduce((n, s) => n + s.bill!.total, 0) / billed.length) : 0,
      rejected: kotsToday.filter(k => k.status === 'rejected' || k.status === 'failed').length,
    },
    week,
    openTables,
    topDishes: [...dishes.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 10),
    menu: { total, soldOut },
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
