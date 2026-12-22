import type { Metadata } from 'next';
import Link from 'next/link';
import { Fragment } from 'react';
import { notFound } from 'next/navigation';
import { requireOwner } from '@/lib/owner/auth';
import { sessionById } from '@/lib/orders/store';
import { remainingPaise } from '@/lib/orders';
import { summary } from '@/lib/owner/orders';
import { logView } from '@/lib/owner/log';
import { KOT_STATUS, KOT_TONE, TABLE_STATUS, TABLE_TONE, clock, plural, rupees, when } from '@/lib/owner/format';
import { Card, Notice, Page, Pill } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'Order — Skypark admin', robots: { index: false, follow: false } };

const money = (n: number) => rupees(n, true);

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireOwner('manager');
  const raw = (await params).id;
  let id = raw;
  try { id = decodeURIComponent(raw); } catch {}
  const s = await sessionById(id);
  if (!s) notFound();
  await logView(admin.email, 'viewed order', `${s.id} (table ${s.table})`);
  const row = summary(s);
  const left = remainingPaise(s) / 100;
  const events = [
    { at: s.openedAt, text: 'Table opened' },
    ...s.kots.map((k, i) => ({ at: k.createdAt, text: `Round ${i + 1} ${k.source === 'pos' ? 'added at the till' : 'sent from the app'}` })),
    ...(s.bill ? [{ at: s.bill.receivedAt, text: `Bill of ${money(s.bill.total)} arrived` }] : []),
    ...(s.payments ?? []).filter(p => p.status === 'paid' && p.paidAt).map(p => ({ at: p.paidAt!, text: `${money(p.amount / 100)} paid in the app` })),
    ...(s.closedAt ? [{ at: s.closedAt, text: 'Table closed' }] : []),
  ].sort((a, b) => a.at.localeCompare(b.at));

  return (
    <Page
      back={{ href: '/owner/orders', label: 'Orders' }}
      title={<>Table {s.table} <Pill tone={TABLE_TONE[s.status]}>{TABLE_STATUS[s.status]}</Pill>{row.test ? <Pill dot={false}>Test</Pill> : null}</>}
      sub={<>{when(s.openedAt)}, {plural(row.items, 'dish', 'dishes')}, {money(row.bill ?? row.ordered)}</>}
    >
      {row.issues.length ? <Notice tone="bad">{row.issues.join('. ')}</Notice> : null}
      <div className="a-cols a-cols--wide">
        <Card title="What they ordered" side={plural(s.kots.length, 'round')}>
          {s.kots.map((k, i) => (
            <div key={k.id} className="a-round">
              <div className="a-round__top"><span>Round {i + 1}, {clock(k.createdAt)}{k.source === 'pos' ? ', at the till' : ''}</span><Pill tone={KOT_TONE[k.status]}>{KOT_STATUS[k.status] ?? k.status}</Pill></div>
              <ul className="a-qty">
                {k.items.map((it, j) => <li key={j}><b>{it.quantity}</b><span>{it.name}</span><span className="a-dim">{money(it.price * it.quantity)}</span>{it.notes ? <i>{it.notes}</i> : null}</li>)}
              </ul>
              {k.reason ? <p className="a-small" style={{ color: 'var(--a-bad)' }}>{k.reason}</p> : null}
            </div>
          ))}
        </Card>
        <div className="a-stack">
          <Card title="Bill" side={s.bill?.url ? <a className="a-link" href={s.bill.url} target="_blank" rel="noreferrer">Open bill</a> : undefined}>
            {s.bill ? (
              <dl className="a-dl">
                <dt>Items</dt><dd className="a-num">{money(s.bill.itemTotal)}</dd>
                {s.bill.discountTotal ? <><dt>Discount</dt><dd className="a-num">−{money(s.bill.discountTotal)}</dd></> : null}
                {s.bill.charges.map((c, i) => <Fragment key={`c${i}`}><dt>{c.type}</dt><dd className="a-num">{money(c.amount)}</dd></Fragment>)}
                {s.bill.taxes.map((t, i) => <Fragment key={`t${i}`}><dt>{t.type}{t.percent ? ` ${t.percent}%` : ''}</dt><dd className="a-num">{money(t.amount)}</dd></Fragment>)}
                <dt className="a-total">Total</dt><dd className="a-num a-total">{money(s.bill.total)}</dd>
                <dt>Paid in the app</dt><dd className="a-num">{money(row.paid)}</dd>
                {left >= 1 ? <><dt>{s.status === 'closed' ? 'Not paid in the app' : 'Still to pay'}</dt><dd className="a-num">{money(left)}</dd></> : null}
              </dl>
            ) : <p className="a-dim">No bill yet. Ordered so far: {money(row.ordered)}.</p>}
            {s.bill && left >= 1 && s.status === 'closed' ? <p className="a-note">Probably paid at the counter. Check PetPooja.</p> : null}
          </Card>
          <Card title="Payments">
            {s.payments?.length ? (
              <ul className="a-pairs">
                {s.payments.map(p => {
                  const real = !p.orderId.startsWith('SIM');
                  return (
                    <li key={p.orderId}>
                      <span>{money(p.amount / 100)}<span className="a-item__sub">{p.status === 'paid' ? when(p.paidAt) : 'Started, not finished'}{real ? '' : ', simulated'}</span></span>
                      <span>
                        {p.paymentId && real ? <a className="a-link" href={`https://dashboard.razorpay.com/app/payments/${encodeURIComponent(p.paymentId)}`} target="_blank" rel="noreferrer">Razorpay</a> : null}
                        {p.guestId ? <> <Link className="a-link" href={`/owner/guests/${encodeURIComponent(p.guestId)}`} prefetch={false}>Guest</Link></> : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="a-dim">Nothing paid through the app.</p>}
            <p className="a-note">Refunds are made in the Razorpay dashboard.</p>
          </Card>
        </div>
      </div>
      <div className="a-cols a-cols--wide">
        <Card title="Timeline"><ul className="a-time">{events.map((e, i) => <li key={i}><time dateTime={e.at}>{clock(e.at, true)}</time><span>{e.text}</span></li>)}</ul></Card>
        <Card title="References">
          <dl className="a-dl">
            <dt>Order</dt><dd className="a-mono">{s.id}</dd>
            {s.petpoojaParentId ? <><dt>PetPooja</dt><dd className="a-mono">{s.petpoojaParentId}</dd></> : null}
            {s.bill ? <><dt>Invoice</dt><dd className="a-mono">{s.bill.invoiceId}</dd></> : null}
            {s.kots.some(k => k.petpoojaOrderId) ? <><dt>Kitchen tickets</dt><dd className="a-mono">{s.kots.map(k => k.petpoojaOrderId).filter(Boolean).join(', ')}</dd></> : null}
            {(s.payments ?? []).map(p => <Fragment key={p.orderId}><dt>Payment</dt><dd className="a-mono">{p.orderId}{p.paymentId ? ` / ${p.paymentId}` : ''}</dd></Fragment>)}
            <dt>Told PetPooja</dt><dd>{s.settled ? 'Yes, it’s paid' : s.settleError ? `Failed: ${s.settleError}` : 'No'}</dd>
            {s.mode ? <><dt>Ordering mode</dt><dd>{s.mode === 'mock' ? 'Test' : 'Live'}</dd></> : null}
          </dl>
        </Card>
      </div>
    </Page>
  );
}
