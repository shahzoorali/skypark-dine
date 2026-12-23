'use client';

import Link from 'next/link';
import { useState } from 'react';
import { RateDishes } from '@/components/Guest';
import { JoinAfterPaying } from '@/components/Loyalty';
import { AfterMeal, KnowMe } from '@/components/Member';
import { Receipt } from '@/components/Ordering';
import { clearPastOrders, usePastOrders, type PastOrder } from '@/lib/visit';

const inr = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export function ThankYou() {
  const orders = usePastOrders();
  const [open, setOpen] = useState(false);
  const last = orders?.[0];
  return (
    <div className="thanks">
      <span className="thanks__tick" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
      </span>
      <h1 className="thanks__title">Thank you!</h1>
      {last ? (
        <>
          <p className="thanks__paid"><strong>{inr(last.paid)}</strong> {last.counter ? 'settled at the counter' : 'paid'} · Table {last.table}</p>
          <p className="thanks__text">Bill no. {last.bill.invoiceId} · {when(last.paidAt)}{last.test ? ' · Test order' : ''}</p>
        </>
      ) : null}
      <p className="thanks__text">You&rsquo;re all set. We hope to see you again soon.</p>
      <div className="thanks__actions">
        <Link href="/" className="notfound__btn">Go to home</Link>
        {last ? <button type="button" className="order__billbtn" onClick={() => setOpen(v => !v)} aria-expanded={open}>{open ? 'Hide bill' : 'View bill'}</button> : null}
        <Link href="/orders" className="order__billbtn">My past orders</Link>
      </div>
      {open && last ? <Receipt table={last.table} bill={last.bill} items={last.items} /> : null}
      {last && !last.counter ? <JoinAfterPaying paid={last.paid} /> : null}
      {last?.counter ? <p className="thanks__text">Loyalty cups fill when you pay in the app. Try it next time.</p> : null}
      <KnowMe />
      {last ? <AfterMeal table={last.table} openedAt={last.id} /> : null}
      <RateDishes refresh />
      <p className="thanks__scan">Want to order more? Scan the QR code on your table again.</p>
    </div>
  );
}

function PastOrderRow({ order }: { order: PastOrder }) {
  const [open, setOpen] = useState(false);
  const count = order.items.reduce((n, i) => n + i.quantity, 0);
  return (
    <li className="pastorder">
      <button type="button" className="pastorder__head" onClick={() => setOpen(v => !v)} aria-expanded={open}>
        <span>
          <strong>{when(order.paidAt)}</strong>
          <span className="pastorder__sub">Table {order.table} · {count} item{count === 1 ? '' : 's'}{order.counter ? ' · At the counter' : ''}{order.test ? ' · Test order' : ''}</span>
          <span className="pastorder__sub">{order.items.slice(0, 3).map(i => i.name).join(', ')}{order.items.length > 3 ? '…' : ''}</span>
        </span>
        <span className="pastorder__total">{inr(order.paid)}<span aria-hidden="true">{open ? ' ▴' : ' ▾'}</span></span>
      </button>
      {open ? <Receipt table={order.table} bill={order.bill} items={order.items} /> : null}
    </li>
  );
}

export function PastOrders() {
  const orders = usePastOrders();
  const [asking, setAsking] = useState(false);
  if (!orders) return <p className="thanks__text" aria-busy="true">Loading…</p>;
  if (!orders.length) return <p className="thanks__text">No past orders on this phone yet. Your bills will show here after you order and pay.</p>;
  return (
    <>
      <ul className="pastorders">{orders.map(o => <PastOrderRow key={o.id} order={o} />)}</ul>
      <p className="order__fine">Kept on this phone only: your last 20 bills.</p>
      {asking ? (
        <div className="order__confirm" role="alertdialog" aria-labelledby="clear-q">
          <p id="clear-q">Remove all past orders from this phone? This can&rsquo;t be undone.</p>
          <div className="order__confirm-btns">
            <button type="button" className="order__billbtn" onClick={() => setAsking(false)}>Keep them</button>
            <button type="button" className="waiter__btn" onClick={clearPastOrders}>Remove</button>
          </div>
        </div>
      ) : <button type="button" className="chat__link" onClick={() => setAsking(true)}>Remove from this phone</button>}
    </>
  );
}

/** Home page link; only when this phone has past orders. */
export function PastOrdersLink() {
  const orders = usePastOrders();
  if (!orders?.length) return null;
  return <Link href="/orders" className="pastlink"><span>My past orders</span><span aria-hidden="true">{orders.length} ›</span></Link>;
}
