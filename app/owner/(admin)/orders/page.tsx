import type { Metadata } from 'next';
import Link from 'next/link';
import { requireOwner } from '@/lib/owner/auth';
import { archiveClosed, everySession } from '@/lib/orders/store';
import { RANGES, STATUSES, filterSessions, type Range, type StatusFilter } from '@/lib/owner/orders';
import { loadOrderingMode, orderingMode } from '@/lib/orders';
import { TABLE_STATUS, TABLE_TONE, plural, rupees, when } from '@/lib/owner/format';
import { Empty, Figures, Page, Pill, SearchForm, Segments } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'Orders — Skypark admin', robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ r?: string; s?: string; q?: string; t?: string }> };
const COLS = { '--cols': '96px 136px 1fr 150px 96px 96px' } as React.CSSProperties;

export default async function OrdersPage({ searchParams }: Props) {
  await requireOwner('manager');
  await loadOrderingMode();
  const sp = await searchParams;
  const range: Range = sp.r && Object.hasOwn(RANGES, sp.r) ? (sp.r as Range) : '7d';
  const status: StatusFilter = sp.s && Object.hasOwn(STATUSES, sp.s) ? (sp.s as StatusFilter) : 'all';
  const q = (sp.q ?? '').trim().slice(0, 60);
  const testMode = orderingMode() === 'mock';
  // Test orders show by default only while testing.
  const tests = sp.t ? sp.t === '1' : testMode;
  await archiveClosed().catch(() => 0);
  const everything = await everySession();
  const rows = filterSessions(everything, { range, status, q, tests });
  const hidden = tests ? 0 : filterSessions(everything, { range, status, q, tests: true }).length - rows.length;
  // Money counts real orders; in test mode there are none, so it counts what is listed.
  const real = testMode ? rows : rows.filter(r => !r.test);
  const issues = rows.filter(r => r.issues.length).length;
  const href = (p: { r?: string; s?: string; t?: string }) => {
    const v = { r: range, s: status, t: sp.t, q, ...p };
    const out = new URLSearchParams();
    if (v.q) out.set('q', v.q);
    if (v.r !== '7d') out.set('r', v.r);
    if (v.s !== 'all') out.set('s', v.s);
    if (v.t) out.set('t', v.t);
    return `/owner/orders${out.size ? `?${out}` : ''}`;
  };

  return (
    <Page title="Orders" sub="One row per table visit, with all its rounds and its bill. Bills made only at the counter are in PetPooja.">
      <div className="a-tools">
        <SearchForm action="/owner/orders" q={q} placeholder="Table, order, invoice or payment ID" keep={{ r: range === '7d' ? undefined : range, s: status === 'all' ? undefined : status, t: sp.t }} />
        <Segments label="Dates" items={(Object.keys(RANGES) as Range[]).map(k => ({ href: href({ r: k }), label: RANGES[k], on: k === range }))} />
        <Segments label="Status" items={(Object.keys(STATUSES) as StatusFilter[]).map(k => ({ href: href({ s: k }), label: STATUSES[k], on: k === status }))} />
      </div>
      <Figures label="Orders shown" items={[
        { name: 'Table visits', value: rows.length },
        { name: 'Ordered', value: rupees(real.reduce((n, r) => n + r.ordered, 0)) },
        { name: 'Paid in the app', value: rupees(real.reduce((n, r) => n + r.paid, 0)) },
        { name: 'With issues', value: issues },
      ]} />
      {rows.length ? (
        <div className="a-table" style={COLS}>
          <div className="a-table__head" aria-hidden="true"><span>Table</span><span>Opened</span><span>Ordered</span><span>Status</span><span className="a-num">Total</span><span className="a-num">Paid</span></div>
          {rows.slice(0, 200).map(r => (
            <Link key={r.id} className="a-tr" href={`/owner/orders/${encodeURIComponent(r.id)}`} prefetch={false}>
              <span><b>Table {r.table}</b></span>
              <span className="a-wide a-dim">{when(r.openedAt)}</span>
              <span className="a-wide">{plural(r.items, 'dish', 'dishes')} in {plural(r.rounds, 'round')}{r.fromTill ? `, ${r.fromTill} at the till` : ''}</span>
              <span className="a-row"><Pill tone={TABLE_TONE[r.status]}>{TABLE_STATUS[r.status] ?? r.status}</Pill>{r.test ? <Pill dot={false}>Test</Pill> : null}</span>
              <span className="a-num"><b>{rupees(r.bill ?? r.ordered)}</b></span>
              <span className="a-num a-wide">{r.paid ? rupees(r.paid) : <span className="a-dim">—</span>}</span>
              <span className="a-line a-phone">{when(r.openedAt)}, {plural(r.items, 'dish', 'dishes')}{r.paid ? `, paid ${rupees(r.paid)}` : ''}</span>
              {r.issues.length ? <span className="a-tr__full">{r.issues.join('. ')}</span> : null}
            </Link>
          ))}
        </div>
      ) : <Empty title="No orders match">Try more days or a different status.</Empty>}
      <p className="a-note">
        {rows.length > 200 ? `Showing the newest 200 of ${rows.length}. ` : ''}
        {hidden ? <>{plural(hidden, 'test visit')} hidden. <Link className="a-link" href={href({ t: '1' })}>Show</Link></> : tests && rows.some(r => r.test) ? <>Test visits are included. <Link className="a-link" href={href({ t: '0' })}>Hide</Link></> : null}
      </p>
    </Page>
  );
}
