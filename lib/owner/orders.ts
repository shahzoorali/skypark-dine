import type { TableSession } from '@/lib/orders/types';

/** Admin views of table sessions ("orders" in the admin: one per table visit). */

export const isTest = (s: TableSession) =>
  s.mode === 'mock' || s.kots.some(k => k.petpoojaOrderId?.startsWith('MOCK')) || !!s.bill?.invoiceId.startsWith('MOCK') || !!s.payments?.some(p => p.orderId.startsWith('SIM'));

const counted = (s: TableSession) => s.kots.filter(k => k.status === 'accepted' || k.status === 'sent');

export function summary(s: TableSession) {
  const items = counted(s).flatMap(k => k.items);
  const paid = (s.payments ?? []).filter(p => p.status === 'paid').reduce((n, p) => n + p.amount, 0) / 100;
  const issues: string[] = [];
  const money: string[] = [];
  const bad = s.kots.filter(k => k.status === 'rejected' || k.status === 'failed');
  if (bad.length) issues.push(`${bad.length} round${bad.length > 1 ? 's' : ''} ${bad.every(k => k.status === 'failed') ? 'failed' : 'rejected/failed'}`);
  // Kept while money may need to go back to a guest (refunds are made in Razorpay).
  if (s.bill && paid - s.bill.total >= 1) money.push(`Overpaid by ₹${(paid - s.bill.total).toFixed(2)} — refund in Razorpay`);
  else if (s.closedAt && s.payments?.some(p => p.status === 'paid' && p.paidAt && p.paidAt > s.closedAt!)) money.push('Paid in the app after the till closed it — check for a double payment');
  if (s.settleError) money.push('PetPooja not told it was paid');
  issues.push(...money);
  return {
    id: s.id, table: s.table, openedAt: s.openedAt, closedAt: s.closedAt, status: s.status, test: isTest(s),
    rounds: s.kots.length, fromTill: s.kots.filter(k => k.source === 'pos').length,
    items: items.reduce((n, i) => n + i.quantity, 0),
    ordered: items.reduce((n, i) => n + i.price * i.quantity, 0),
    bill: s.bill?.total, paid, invoice: s.bill?.invoiceId, issues,
    /** The issues that may still need someone after the guests have left. */
    money,
  };
}

export type Range = 'today' | '7d' | '30d' | 'all';
export type StatusFilter = 'all' | 'open' | 'paid' | 'closed' | 'issues';
export const RANGES: Record<Range, string> = { today: 'Today', '7d': '7 days', '30d': '30 days', all: 'All time' };
export const STATUSES: Record<StatusFilter, string> = { all: 'Any status', open: 'Open', paid: 'Paid', closed: 'Closed', issues: 'With issues' };

function istDayStart(): number {
  const now = Date.now() + 330 * 60 * 1000;
  return Math.floor(now / 86_400_000) * 86_400_000 - 330 * 60 * 1000;
}

export function filterSessions(all: TableSession[], o: { range: Range; status: StatusFilter; q: string; tests: boolean }) {
  const from = o.range === 'today' ? istDayStart() : o.range === '7d' ? Date.now() - 7 * 86_400_000 : o.range === '30d' ? Date.now() - 30 * 86_400_000 : 0;
  const q = o.q.trim().toLowerCase();
  return all.map(s => ({ s, row: summary(s) })).filter(({ s, row }) => {
    if (Date.parse(s.openedAt) < from) return false;
    if (!o.tests && row.test) return false;
    if (o.status === 'open' && !['open', 'bill_requested', 'billed'].includes(s.status)) return false;
    if (o.status === 'paid' && s.status !== 'paid' && !(s.status === 'closed' && row.paid > 0)) return false;
    if (o.status === 'closed' && s.status !== 'closed') return false;
    if (o.status === 'issues' && !row.issues.length) return false;
    if (q) {
      const hay = [s.id, s.bill?.invoiceId, ...(s.payments ?? []).flatMap(p => [p.orderId, p.paymentId]), ...s.kots.map(k => k.petpoojaOrderId)]
        .filter(Boolean).map(x => String(x).toLowerCase());
      // "42", "T42" or "table 42" means a table; anything longer is an ID search.
      const table = q.match(/^(?:table\s*)?([a-z]?\d{1,4})$/)?.[1];
      // Tables can also have names ("Jango", "Inside 1").
      const named = s.table.toLowerCase().includes(q.replace(/^table\s+/, ''));
      if (table) { if (table !== s.table.toLowerCase()) return false; }
      else if (!named && !hay.some(h => h.includes(q))) return false;
    }
    return true;
  }).map(x => x.row);
}
