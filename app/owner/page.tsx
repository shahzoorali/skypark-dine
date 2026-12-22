import type { Metadata } from 'next';
import { requireOwner } from '@/lib/owner/auth';
import { dashboardData } from '@/lib/owner/stats';
import Link from 'next/link';
import { AutoRefresh, ReviewActions } from '@/components/OwnerControls';
import { OwnerNav } from '@/components/OwnerNav';
import { HealthStrip } from '@/components/OwnerHealth';
import { allChats, chatStats } from '@/lib/chats';
import { FoodIcon } from '@/components/FoodIcons';
import { KeyExpiryGauge } from '@/components/OwnerKeyGauge';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Owner dashboard — SKYPARK CAFE', robots: { index: false, follow: false } };

const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const MODE_LABEL = { off: 'Ordering off', mock: 'Test mode', live: 'Live' };

export default async function OwnerPage() {
  const admin = await requireOwner('manager');
  const [d, chats] = await Promise.all([dashboardData(), allChats()]);
  const ai = chatStats(chats.filter(c => Date.parse(c.updatedAt) > Date.now() - 7 * 86400000));
  const peak = Math.max(1, ...d.week.map(w => w.revenue));

  return (
    <main className="app owner">
      <AutoRefresh />
      <OwnerNav admin={admin} active="/owner" />
      <header className="owner__head">
        <div>
          <h1 className="owner__title">Today at Skypark</h1>
          <p className="owner__sub">
            <span className={`owner__mode owner__mode--${d.mode}`}>{MODE_LABEL[d.mode]}</span> · updates every 30 s
          </p>
        </div>
      </header>

      <HealthStrip />
      <KeyExpiryGauge />
      <section className="owner__kpis" aria-label="Today">
        <div className="kpi"><FoodIcon name="gift" size={34} /><span className="kpi__value">{rupees(d.today.revenue)}</span><span className="kpi__label">Paid in the app ({d.today.payments})</span></div>
        <div className="kpi"><FoodIcon name="cloche" size={34} /><span className="kpi__value">{d.today.tablesServed}</span><span className="kpi__label">Tables ordered</span></div>
        <div className="kpi"><FoodIcon name="burger" size={34} /><span className="kpi__value">{d.today.itemsSold}</span><span className="kpi__label">Dishes in {d.today.rounds} rounds</span></div>
        <div className="kpi"><FoodIcon name="hotDrink" size={34} /><span className="kpi__value">{d.today.averageBill ? rupees(d.today.averageBill) : '—'}</span><span className="kpi__label">Average bill</span></div>
      </section>
      {d.today.rejected ? <p className="order__error">{d.today.rejected} order round{d.today.rejected > 1 ? 's' : ''} rejected or failed today — check Live tables.</p> : null}
      <p className="owner__fine">Counts orders placed through the app. Bills paid at the counter are in PetPooja.</p>

      <section className="owner__card">
        <h2 className="owner__h2">Live tables <span className="owner__count">{d.openTables.length}</span></h2>
        {d.openTables.length ? (
          <ul className="owner__list">
            {d.openTables.map(t => (
              <li key={t.table}>
                <span>Table {t.table}{t.waiting ? ` · ${t.waiting} waiting for till` : ''}</span>
                <span>{rupees(t.ordered)}{t.paid ? ` · paid ${rupees(t.paid)}` : ''}</span>
              </li>
            ))}
          </ul>
        ) : <p className="owner__fine">No tables are ordering through the app right now.</p>}
        <Link className="owner__btn" href="/owner/live">Open live tables</Link>
      </section>

      <section className="owner__card">
        <h2 className="owner__h2">AI waiter — last 7 days</h2>
        <dl className="owner__stats">
          <div><dt>Chats</dt><dd>{ai.chats}</dd></div>
          <div><dt>Questions</dt><dd>{ai.questions}</dd></div>
          <div><dt>👍 / 👎</dt><dd>{ai.up} / {ai.down}</dd></div>
          <div><dt>Errors</dt><dd>{ai.failed}</dd></div>
          <div><dt>First word</dt><dd>{ai.medianFirstWordMs ? `${(ai.medianFirstWordMs / 1000).toFixed(1)} s` : '—'}</dd></div>
          <div><dt>Signed in</dt><dd>{ai.signedIn}</dd></div>
        </dl>
        <Link className="owner__btn" href={ai.down ? '/owner/chats?f=down' : '/owner/chats'}>{ai.down ? `Review ${ai.down} bad answer${ai.down > 1 ? 's' : ''}` : 'Open chats'}</Link>
      </section>

      <div className="owner__grid">
        <section className="owner__card">
          <h2 className="owner__h2">Paid in the app — last 7 days</h2>
          <ul className="bars">
            {d.week.map(w => (
              <li key={w.day}>
                <span className="bars__bar" style={{ height: `${Math.max(3, (w.revenue / peak) * 100)}%` }} title={`${rupees(w.revenue)} · ${w.tables} tables`} />
                <span className="bars__value">{w.revenue ? rupees(w.revenue) : '—'}</span>
                <span className="bars__day">{w.day}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="owner__card">
          <h2 className="owner__h2">Top dishes today</h2>
          {d.topDishes.length ? (
            <ol className="owner__list">
              {d.topDishes.map(x => <li key={x.name}><span>{x.name}</span><span>{x.quantity} · {rupees(x.revenue)}</span></li>)}
            </ol>
          ) : <p className="owner__fine">Nothing ordered through the app yet today.</p>}
        </section>

        <section className="owner__card">
          <h2 className="owner__h2">Sold out now <span className="owner__count">{d.menu.soldOut.length} of {d.menu.total}</span></h2>
          {d.menu.soldOut.length ? (
            <ul className="owner__list">
              {d.menu.soldOut.map(x => <li key={x.name}><span>{x.name}</span><span className="owner__muted">{x.section}</span></li>)}
            </ul>
          ) : <p className="owner__fine">Everything is available.</p>}
          <p className="owner__fine">Switch dishes on and off in PetPooja, then press <strong>Fetch from PetPooja now</strong> on the <Link href="/owner/menu">Menu page</Link>. Guests see the change only after that.</p>
        </section>

        <section className="owner__card">
          <h2 className="owner__h2">Guests</h2>
          <dl className="owner__stats">
            <div><dt>Profiles</dt><dd>{d.guests.total}</dd></div>
            <div><dt>Returning</dt><dd>{d.guests.returning}</dd></div>
            <div><dt>Seen today</dt><dd>{d.guests.seenToday}</dd></div>
            <div><dt>New today</dt><dd>{d.guests.newToday}</dd></div>
            <div><dt>Loyalty members</dt><dd>{d.guests.loyaltyMembers}</dd></div>
            <div><dt>Rewards waiting / used</dt><dd>{d.guests.rewardsWaiting} / {d.guests.rewardsRedeemed}</dd></div>
          </dl>
          {d.guests.mostLiked.length ? (
            <>
              <h3 className="owner__h3">Most favourited</h3>
              <ol className="owner__list">{d.guests.mostLiked.map(x => <li key={x.name}><span>{x.name}</span><span>♥ {x.count}</span></li>)}</ol>
            </>
          ) : null}
          {d.guests.mostViewed.length ? (
            <>
              <h3 className="owner__h3">Most looked at</h3>
              <ol className="owner__list">{d.guests.mostViewed.map(x => <li key={x.name}><span>{x.name}</span><span>{x.score}</span></li>)}</ol>
            </>
          ) : null}
          <p className="owner__fine">Only guests who agreed to personalisation are counted.</p>
        </section>
      </div>

      <section className="owner__card">
        <h2 className="owner__h2">
          Reviews to check <span className="owner__count">{d.reviews.pending.length}</span>
          {d.reviews.average ? <span className="owner__muted"> · published average ★ {d.reviews.average} ({d.reviews.count})</span> : null}
        </h2>
        {d.reviews.pending.length ? (
          <ul className="owner__reviews">
            {d.reviews.pending.map(r => (
              <li key={r.id} className="oreview">
                <div className="oreview__head">
                  <strong>{r.dishName}</strong>
                  <span className="stars">{'★'.repeat(r.rating)}<span className="stars__off">{'★'.repeat(5 - r.rating)}</span></span>
                </div>
                <p className="oreview__text">“{r.text}” — {r.name}</p>
                <ReviewActions id={r.id} />
              </li>
            ))}
          </ul>
        ) : <p className="owner__fine">No reviews waiting. New reviews stay hidden until you publish them.</p>}
      </section>
    </main>
  );
}
