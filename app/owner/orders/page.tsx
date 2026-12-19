import type { Metadata } from 'next';
import Link from 'next/link';
import { requireOwner } from '@/lib/owner/auth';
import { archiveClosed, everySession } from '@/lib/orders/store';
import { RANGES, STATUSES, filterSessions, type Range, type StatusFilter } from '@/lib/owner/orders';
import { loadOrderingMode, orderingMode } from '@/lib/orders';
import { OwnerNav } from '@/components/OwnerNav';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Orders — SKYPARK CAFE', robots: { index: false, follow: false } };

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const STATUS: Record<string, string> = { open: 'Ordering', bill_requested: 'Bill requested', billed: 'Bill sent', paid: 'Paid', closed: 'Closed' };

type Props = { searchParams: Promise<{ r?: string; s?: string; q?: string; t?: string }> };

export default async function OwnerOrdersPage({ searchParams }: Props) {
  const admin = await requireOwner('manager');
  await loadOrderingMode();
  const sp = await searchParams;
  const range: Range = sp.r && sp.r in RANGES ? (sp.r as Range) : '7d';
  const status: StatusFilter = sp.s && sp.s in STATUSES ? (sp.s as StatusFilter) : 'all';
  const q = (sp.q ?? '').slice(0, 60);
  const tests = sp.t !== '0';
  await archiveClosed().catch(() => 0);
  const rows = filterSessions(await everySession(), { range, status, q, tests });
  const real = rows.filter(r => !r.test);
  const href = (p: Partial<{ r: string; s: string; t: string }>) => {
    const v = { r: range, s: status, t: tests ? '1' : '0', ...(q ? { q } : {}), ...p };
    return `/owner/orders?${new URLSearchParams(Object.fromEntries(Object.entries(v).filter(([k, x]) => !(k === 'r' && x === '7d') && !(k === 's' && x === 'all') && !(k === 't' && x === '1'))))}`;
  };

  return (
    <main className="app owner">
      <OwnerNav admin={admin} active="/owner/orders" />
      <header className="owner__head">
        <div>
          <h1 className="owner__title">Orders</h1>
          <p className="owner__sub">One row per table visit through the app (all its rounds and its bill). Ordering is <strong>{orderingMode()}</strong>{orderingMode() === 'mock' ? ' — test orders, nothing reaches the kitchen' : ''}. Counter-only bills live in PetPooja.</p>
        </div>
      </header>

      <section className="owner__kpis" aria-label="Orders">
        <div className="kpi"><span className="kpi__value">{rows.length}</span><span className="kpi__label">Table visits{tests && rows.length !== real.length ? ` (${rows.length - real.length} test)` : ''}</span></div>
        <div className="kpi"><span className="kpi__value">{rupees(real.reduce((n, r) => n + r.ordered, 0))}</span><span className="kpi__label">Ordered (real)</span></div>
        <div className="kpi"><span className="kpi__value">{rupees(real.reduce((n, r) => n + r.paid, 0))}</span><span className="kpi__label">Paid in app (real)</span></div>
        <div className="kpi"><span className="kpi__value">{rows.filter(r => r.issues.length).length}</span><span className="kpi__label">With issues</span></div>
      </section>

      <section className="owner__card">
        <form className="oadmin__add" action="/owner/orders">
          <input name="q" defaultValue={q} placeholder="Table number, order ID, invoice or Razorpay ID" aria-label="Search orders" />
          {range !== '7d' ? <input type="hidden" name="r" value={range} /> : null}
          {status !== 'all' ? <input type="hidden" name="s" value={status} /> : null}
          {!tests ? <input type="hidden" name="t" value="0" /> : null}
          <button className="owner__btn owner__btn--ok">Search</button>
        </form>
        <nav className="ochat__filters" style={{ marginTop: 12 }}>
          {(Object.keys(RANGES) as Range[]).map(k => <Link key={k} href={href({ r: k })} className={`chat__chip${k === range ? ' chat__chip--yes' : ''}`}>{RANGES[k]}</Link>)}
        </nav>
        <nav className="ochat__filters" style={{ marginTop: 8 }}>
          {(Object.keys(STATUSES) as StatusFilter[]).map(k => <Link key={k} href={href({ s: k })} className={`chat__chip${k === status ? ' chat__chip--yes' : ''}`}>{STATUSES[k]}</Link>)}
          <Link href={href({ t: tests ? '0' : '1' })} className={`chat__chip${tests ? '' : ' chat__chip--yes'}`}>{tests ? 'Hide test orders' : 'Test orders hidden'}</Link>
        </nav>
        {rows.length ? (
          <ul className="ochat__list">
            {rows.slice(0, 200).map(r => (
              <li key={r.id}>
                <Link href={`/owner/orders/${encodeURIComponent(r.id)}`} prefetch={false} className="ochat__item">
                  <span className="ochat__q">
                    Table {r.table} · {STATUS[r.status] ?? r.status} · {rupees(r.bill ?? r.ordered)}
                    {r.test ? <span className="omenu__tag"> TEST</span> : null}
                    {r.issues.length ? <span className="omenu__up"> ⚠️ {r.issues.join(', ')}</span> : null}
                  </span>
                  <span className="owner__muted">
                    {when(r.openedAt)} · {r.rounds} round{r.rounds === 1 ? '' : 's'}{r.fromTill ? ` (${r.fromTill} from till)` : ''} · {r.items} item{r.items === 1 ? '' : 's'}
                    {r.paid ? ` · paid ${rupees(r.paid)}` : ''} · {r.id}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="owner__fine">No orders match.</p>}
        {rows.length > 200 ? <p className="owner__fine">Showing the newest 200 of {rows.length}.</p> : null}
      </section>
    </main>
  );
}
