import Link from 'next/link';
import { CloseTableButton } from '@/components/OwnerControls';
import type { DashboardData } from '@/lib/owner/stats';

const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

const TABLE_STATUS: Record<string, string> = {
  open: 'Ordering',
  bill_requested: 'Bill requested',
  billed: 'Bill sent — unpaid',
  paid: 'Paid',
};
const KOT_STATUS: Record<string, string> = {
  sending: 'Sending',
  sent: 'Waiting for till',
  accepted: 'Accepted',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  failed: 'Failed',
};

/** Tables ordering through the app right now, with each round and a close button. */
export function LiveTables({ d, links = false }: { d: Pick<DashboardData, 'openTables'>; links?: boolean }) {
  return (
      <section className="owner__card">
      <h2 className="owner__h2">Live tables <span className="owner__count">{d.openTables.length}</span></h2>
      {d.openTables.length === 0 ? (
        <p className="owner__fine">No tables are ordering through the app right now.</p>
      ) : (
        <ul className="owner__tables">
          {d.openTables.map(t => (
            <li key={t.table} className={`otable otable--${t.status}${t.waiting ? ' otable--waiting' : ''}`}>
              <div className="otable__head">
                <strong>Table {t.table}</strong>
                <span className="otable__status">{t.waiting ? `${t.waiting} waiting for till` : TABLE_STATUS[t.status]}</span>
              </div>
              <p className="otable__money">
                Ordered {rupees(t.ordered)}
                {t.billTotal !== undefined ? ` · Bill ${rupees(t.billTotal)}` : ''}
                {t.paid ? ` · Paid ${rupees(t.paid)}` : ''} · since {time(t.openedAt)}
              </p>
              <ol className="otable__rounds">
                {t.rounds.map((r, i) => (
                  <li key={i}>
                    <span className={`otable__kot otable__kot--${r.status}`}>{KOT_STATUS[r.status]}</span> {time(r.createdAt)}
                    {r.source === 'pos' ? ' (till)' : ''} — {r.items}
                  </li>
                ))}
              </ol>
              <div className="ochat__row">
                <CloseTableButton table={t.table} />
                {links ? <Link className="owner__link" prefetch={false} href={`/owner/orders/${encodeURIComponent(t.id)}`}>Details →</Link> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
