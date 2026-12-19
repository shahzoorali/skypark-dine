import type { Metadata } from 'next';
import Link from 'next/link';
import { Fragment } from 'react';
import { notFound } from 'next/navigation';
import { requireOwner } from '@/lib/owner/auth';
import { sessionById } from '@/lib/orders/store';
import { remainingPaise } from '@/lib/orders';
import { summary } from '@/lib/owner/orders';
import { logView } from '@/lib/owner/log';
import { OwnerNav } from '@/components/OwnerNav';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Order — SKYPARK CAFE', robots: { index: false, follow: false } };

const when = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '—');
const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const STATUS: Record<string, string> = { open: 'Ordering', bill_requested: 'Bill requested', billed: 'Bill sent — unpaid', paid: 'Paid', closed: 'Closed' };
const KOT: Record<string, string> = { sending: 'Sending', sent: 'Waiting for till', accepted: 'Accepted', rejected: 'Rejected', cancelled: 'Cancelled', failed: 'Failed' };

export default async function OwnerOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireOwner('manager');
  const raw = (await params).id;
  let id = raw;
  try { id = decodeURIComponent(raw); } catch {}
  const s = await sessionById(id);
  if (!s) notFound();
  await logView(admin.email, 'viewed order', `${s.id} (table ${s.table})`);
  const row = summary(s);
  const left = remainingPaise(s) / 100;

  return (
    <main className="app owner">
      <OwnerNav admin={admin} active="/owner/orders" />
      <header className="owner__head">
        <div>
          <h1 className="owner__title">Table {s.table} {row.test ? <span className="omenu__tag">TEST</span> : null}</h1>
          <p className="owner__sub"><Link href="/owner/orders">← All orders</Link> · {STATUS[s.status]} · order ID <strong className="ochat__code">{s.id}</strong>
            {s.petpoojaParentId ? <> · PetPooja {s.petpoojaParentId}</> : null}</p>
          {row.issues.length ? <p className="order__error">⚠️ {row.issues.join(' · ')}</p> : null}
        </div>
      </header>

      <div className="owner__grid">
        <section className="owner__card">
          <h2 className="owner__h2">Timeline</h2>
          <ul className="olog">
            <li><span className="owner__muted">{when(s.openedAt)}</span><span>Table opened{s.mode ? ` (ordering ${s.mode})` : ''}</span></li>
            {s.kots.map((k, i) => (
              <li key={k.id}><span className="owner__muted">{when(k.createdAt)}</span>
                <span>Round {i + 1} {k.source === 'pos' ? 'added at the till' : 'from the app'} — <span className={`otable__kot otable__kot--${k.status}`}>{KOT[k.status] ?? k.status}</span>{k.reason ? ` (${k.reason})` : ''}</span></li>
            ))}
            {s.bill ? <li><span className="owner__muted">{when(s.bill.receivedAt)}</span><span>Bill {s.bill.invoiceId} — {rupees(s.bill.total)}</span></li> : null}
            {(s.payments ?? []).map(p => (
              <li key={p.orderId}><span className="owner__muted">{when(p.paidAt)}</span><span>Payment {p.status === 'paid' ? 'received' : 'started, not completed'} — {rupees(p.amount / 100)}</span></li>
            ))}
            {s.closedAt ? <li><span className="owner__muted">{when(s.closedAt)}</span><span>Table closed</span></li> : null}
          </ul>
        </section>

        <section className="owner__card">
          <h2 className="owner__h2">Rounds</h2>
          {s.kots.map((k, i) => (
            <div key={k.id} className="omenu__gap">
              <p><strong>Round {i + 1}</strong> <span className="owner__muted">· {KOT[k.status]} · {k.source === 'pos' ? 'till' : 'app'}{k.petpoojaOrderId ? ` · KOT ${k.petpoojaOrderId}` : ''}</span></p>
              <ul className="owner__list">
                {k.items.map((it, j) => (
                  <li key={j}><span>{it.quantity}× {it.name}{it.notes ? <span className="owner__muted"> — “{it.notes}”</span> : null}</span><span className="owner__muted">{rupees(it.price * it.quantity)}</span></li>
                ))}
              </ul>
            </div>
          ))}
          <p className="owner__fine">Ordered (accepted and waiting rounds): <strong>{rupees(row.ordered)}</strong> · {row.items} items</p>
        </section>

        <section className="owner__card">
          <h2 className="owner__h2">Bill</h2>
          {s.bill ? (
            <dl className="oguest__dl">
              <dt>Invoice</dt><dd>{s.bill.invoiceId}{s.bill.url ? <> · <a href={s.bill.url} target="_blank" rel="noreferrer">open bill</a></> : null}</dd>
              <dt>Items</dt><dd>{rupees(s.bill.itemTotal)}</dd>
              {s.bill.discountTotal ? <><dt>Discount</dt><dd>−{rupees(s.bill.discountTotal)}</dd></> : null}
              {s.bill.charges.map((c, i) => <Fragment key={`c${i}`}><dt>{c.type}</dt><dd>{rupees(c.amount)}</dd></Fragment>)}
              {s.bill.taxes.map((t, i) => <Fragment key={`t${i}`}><dt>{t.type}{t.percent ? ` ${t.percent}%` : ''}</dt><dd>{rupees(t.amount)}</dd></Fragment>)}
              <dt>Total</dt><dd><strong>{rupees(s.bill.total)}</strong></dd>
              <dt>Paid in app</dt><dd>{rupees(row.paid)}{left >= 1 ? (s.status === 'closed' ? ` · ${rupees(left)} not paid in the app (paid at the counter, or not paid)` : ` · ${rupees(left)} still owed`) : ''}</dd>
              <dt>Told PetPooja</dt><dd>{s.settled ? 'Yes — settled' : s.settleError ? `Failed: ${s.settleError}` : '—'}</dd>
            </dl>
          ) : <p className="owner__fine">No bill yet.</p>}
        </section>

        <section className="owner__card">
          <h2 className="owner__h2">Payments</h2>
          {s.payments?.length ? (
            <ul className="olog">
              {s.payments.map(p => {
                const real = !p.orderId.startsWith('SIM');
                return (
                  <li key={p.orderId}>
                    <span className="owner__muted">{p.status === 'paid' ? `Paid ${when(p.paidAt)}` : 'Not completed'}</span>
                    <span>{rupees(p.amount / 100)} · {real ? 'Razorpay' : 'simulated (test)'} order {p.orderId}
                      {p.paymentId ? <> · payment {real ? <a href={`https://dashboard.razorpay.com/app/payments/${encodeURIComponent(p.paymentId)}`} target="_blank" rel="noreferrer">{p.paymentId}</a> : p.paymentId}</> : null}
                      {p.guestId ? <> · <Link href={`/owner/guests/${encodeURIComponent(p.guestId)}`} prefetch={false}>guest</Link></> : null}</span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="owner__fine">No payments through the app.</p>}
          <p className="owner__fine">Refunds are done in the Razorpay dashboard.</p>
        </section>
      </div>
    </main>
  );
}
