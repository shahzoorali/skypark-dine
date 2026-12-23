import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { requireOwner } from '@/lib/owner/auth';
import { dashboardData } from '@/lib/owner/stats';
import { clock, longDay, nowIso, plural, rupees, type Tone } from '@/lib/owner/format';
import { liveKeyExpiry } from '@/lib/live';
import { printerStatus } from '@/lib/printer';
import { AutoRefresh } from '@/components/admin/client';
import { HealthLine } from '@/components/admin/Health';
import { Card, Figures, Page, Pill } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'Today — Skypark admin', robots: { index: false, follow: false } };

const MODE: Record<string, { label: string; tone: Tone }> = {
  off: { label: 'Ordering off', tone: 'bad' }, mock: { label: 'Test mode', tone: 'warn' }, live: { label: 'Ordering live', tone: 'ok' },
};

export default async function TodayPage() {
  const admin = await requireOwner('manager');
  const d = await dashboardData();
  const key = liveKeyExpiry();
  const printer = await printerStatus();
  const now = nowIso();
  const peak = Math.max(1, ...d.week.map(w => w.revenue));
  const gap = d.today.revenue - d.today.revenueYesterday;

  // Everything that needs a person, most urgent first.
  const todo: { tone: Tone; tag: string; text: ReactNode; href: string }[] = [
    ...d.openTables.filter(t => !t.stale).flatMap(t => {
      const text = <><b>Table {t.table}</b>{t.test ? ' (test)' : ''}</>;
      if (t.problems && t.status === 'open') return [{ tone: 'bad' as Tone, tag: 'Kitchen', text: <>{text} has {plural(t.problems, 'round')} the kitchen didn’t get</>, href: '/owner/live' }];
      if (t.status === 'bill_requested') return [{ tone: 'warn' as Tone, tag: 'Bill', text: <>{text} is waiting for its bill, {rupees(t.ordered)}</>, href: '/owner/live' }];
      if (t.waiting) return [{ tone: 'warn' as Tone, tag: 'Till', text: <>{text} has {plural(t.waiting, 'round')} waiting for the till</>, href: '/owner/live' }];
      return [];
    }),
    ...d.issues.slice(0, 5).map(i => ({ tone: 'bad' as Tone, tag: 'Payment', text: <><b>Table {i.table}</b>, {longDay(i.openedAt)}: {i.text}</>, href: `/owner/orders/${encodeURIComponent(i.id)}` })),
    ...(d.reviews.pending.length ? [{ tone: 'info' as Tone, tag: 'Reviews', text: <><b>{plural(d.reviews.pending.length, 'review')}</b> to publish or hide</>, href: '/owner/reviews' }] : []),
    ...(d.ai.downOpen ? [{ tone: 'info' as Tone, tag: 'AI waiter', text: <><b>{plural(d.ai.downOpen, 'chat')}</b> with an answer guests didn’t like</>, href: '/owner/chats?f=down' }] : []),
    ...(d.openTables.some(t => t.stale) ? [{ tone: 'plain' as Tone, tag: 'Tidy up', text: <><b>{plural(d.openTables.filter(t => t.stale).length, 'table')}</b> open with nothing ordered for 8 hours</>, href: '/owner/live' }] : []),
    ...(d.menu ? [] : [{ tone: 'bad' as Tone, tag: 'Menu', text: <>The menu can’t be read, so guests may not see it</>, href: '/owner/menu' }]),
    ...(key.daysLeft <= 60 ? [{ tone: (key.daysLeft <= 30 ? 'bad' : 'warn') as Tone, tag: 'System', text: <>The live table sync key {key.daysLeft > 0 ? `runs out in ${plural(key.daysLeft, 'day')}` : 'has run out'}</>, href: '/owner/health' }] : []),
  ];
  const busy = d.openTables.filter(t => !t.stale);
  // Off overnight is normal: it matters with guests in, or a paid slip not printed.
  if (printer.stuck) todo.unshift({ tone: 'bad', tag: 'Printer', text: <><b>{plural(printer.stuck, 'slip')}</b> not printed at the counter</>, href: '/owner/printer' });
  else if (printer.device && !printer.online && d.mode === 'live' && busy.some(t => !t.test)) todo.unshift({ tone: 'warn', tag: 'Printer', text: <>The slip printer program is not connected</>, href: '/owner/printer' });

  return (
    <Page
      title={<>Today <Pill tone={MODE[d.mode].tone}>{MODE[d.mode].label}</Pill></>}
      sub={<>{longDay(now)}, updated {clock(now)}{d.testing ? '. These figures are test orders.' : ''}</>}
      actions={<HealthLine />}
    >
      <AutoRefresh seconds={30} at={now} />
      <Figures label="Today" items={[
        { name: 'Paid in the app', value: rupees(d.today.revenue), note: d.today.revenueYesterday ? `${rupees(Math.abs(gap))} ${gap >= 0 ? 'more' : 'less'} than this time yesterday` : plural(d.today.payments, 'payment') },
        { name: 'Tables served', value: d.today.tablesServed, note: `${busy.length} open now` },
        { name: 'Dishes ordered', value: d.today.itemsSold, note: `in ${plural(d.today.rounds, 'round')}` },
        { name: 'Average bill', value: d.today.averageBill ? rupees(d.today.averageBill) : '—', note: 'app tables only' },
      ]} />

      <Card title="Needs you" side={todo.length ? plural(todo.length, 'item') : undefined}>
        {todo.length ? (
          <ul className="a-list">
            {todo.map((t, i) => <li key={i}><Link className="a-item" href={t.href} prefetch={false}><span>{t.text}</span><span className="a-item__end"><Pill tone={t.tone}>{t.tag}</Pill></span></Link></li>)}
          </ul>
        ) : <p className="a-dim">Nothing right now. Bill requests, kitchen problems and reviews show up here.</p>}
      </Card>

      <div className="a-cols a-cols--wide">
        <Card title="Paid in the app" side={`${rupees(d.week.reduce((n, w) => n + w.revenue, 0))} in 7 days`}>
          <ul className="a-bars">
            {d.week.map((w, i) => (
              <li key={i} tabIndex={0} aria-label={`${w.day}: ${rupees(w.revenue)}, ${plural(w.tables, 'table')}`}>
                <div className="a-bars__plot">
                  {w.revenue && (w.revenue === peak || i === 6) ? <span className="a-bars__val">{rupees(w.revenue)}</span> : null}
                  <span className="a-bars__bar" style={{ height: w.revenue ? `${Math.max(2, (w.revenue / peak) * 86)}%` : 0 }} />
                </div>
                <span className="a-bars__day">{i === 6 ? 'Today' : w.day}</span>
                <span className="a-tip" aria-hidden="true">{rupees(w.revenue)} from {plural(w.tables, 'table')}</span>
              </li>
            ))}
          </ul>
          <p className="a-note">Bills paid at the counter are in PetPooja, not here.</p>
        </Card>

        <Card title="Top dishes today">
          {d.topDishes.length ? (
            <ol className="a-pairs">{d.topDishes.slice(0, 7).map(x => <li key={x.name}><span>{x.name}</span><span className="a-dim">{x.quantity} sold</span></li>)}</ol>
          ) : <p className="a-dim">No orders through the app yet today.</p>}
        </Card>
      </div>

      <div className="a-cols">
        <Card title="Guests" side={<Link className="a-link" href="/owner/guests">All guests</Link>}>
          <dl className="a-dl">
            <dt>Seen today</dt><dd>{d.guests.seenToday}, {d.guests.newToday} new</dd>
            <dt>Came back</dt><dd>{d.guests.returning} of {d.guests.total}</dd>
            <dt>Loyalty cards</dt><dd>{d.guests.loyaltyMembers}</dd>
            <dt>Rewards</dt><dd>{d.guests.rewardsWaiting} ready, {d.guests.rewardsRedeemed} used</dd>
            {d.guests.mostLiked.length ? <><dt>Favourites</dt><dd>{d.guests.mostLiked.slice(0, 3).map(x => x.name).join(', ')}</dd></> : null}
            {d.guests.mostViewed.length ? <><dt>Most viewed</dt><dd>{d.guests.mostViewed.slice(0, 3).map(x => x.name).join(', ')}</dd></> : null}
          </dl>
        </Card>
        <div className="a-stack">
          <Card title="AI waiter, 7 days" side={<Link className="a-link" href="/owner/chats">All chats</Link>}>
            <dl className="a-dl">
              <dt>Questions</dt><dd>{d.ai.questions} in {plural(d.ai.chats, 'chat')}</dd>
              <dt>Ratings</dt><dd>{d.ai.up} good, {d.ai.down} bad</dd>
              <dt>Typical wait</dt><dd>{d.ai.medianFirstWordMs ? `${(d.ai.medianFirstWordMs / 1000).toFixed(1)} s` : '—'}{d.ai.failed ? `, ${plural(d.ai.failed, 'error')}` : ''}</dd>
            </dl>
          </Card>
          <Card title="Sold out" side={<Link className="a-link" href="/owner/menu">Menu</Link>}>
            {!d.menu ? <p className="a-dim">The menu can’t be read right now.</p>
              : d.menu.soldOut.length ? <ul className="a-pairs">{d.menu.soldOut.slice(0, 8).map(x => <li key={x.name}><span>{x.name}</span><span className="a-dim">{x.section}</span></li>)}</ul>
              : <p className="a-dim">All {d.menu.total} dishes are available.</p>}
            {d.menu && d.menu.soldOut.length > 8 ? <p className="a-note">and {d.menu.soldOut.length - 8} more</p> : null}
          </Card>
        </div>
      </div>
      {admin.role === 'manager' ? <p className="a-note">Settings are view-only for managers. An owner can change them.</p> : null}
    </Page>
  );
}
