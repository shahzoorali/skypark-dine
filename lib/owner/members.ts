import { guestStore, type GuestProfile } from '@/lib/guests';
import { CONTACTS_PER_30_DAYS, STAGE, bringBack, cameBack, insight, isMember, justContacted, knowState, recentContacts, syncVisits, type Insight, type KnowState, type Reason, type Stage } from '@/lib/member';
import { loadOrderingMode } from '@/lib/orderingMode';
import { allSessions } from '@/lib/orders/store';
import { displayName } from '@/lib/owner/guests';

/** Admin: loyalty members, how they are doing, and who to bring back. */

/** A member's stage, or 'untracked' until they say yes to visit history: then we can't tell if they came. */
export type Status = Stage | 'untracked';
export const STATUS: Record<Status, string> = { untracked: 'Visits not tracked', ...STAGE };
export const statusOf = (know: KnowState, i: Insight): Status => (know === 'on' ? i.stage : 'untracked');
export const NOT_TRACKED: Record<'ask' | 'off', string> = { ask: 'Hasn’t answered about visit history', off: 'Said no to visit history' };

export interface MemberRow {
  id: string;
  name: string;
  know: KnowState;
  status: Status;
  insight: Insight;
  reason?: Reason;
  /** May we message them: they said yes to offers, no message this week, and fewer than two in 30 days. */
  contact: 'ok' | 'no-offers' | 'recent' | 'enough';
  lastContact?: string;
}

export function contactState(p: GuestProfile): MemberRow['contact'] {
  if (p.details?.offersConsent?.yes !== true) return 'no-offers';
  return recentContacts(p).length >= CONTACTS_PER_30_DAYS ? 'enough' : justContacted(p) ? 'recent' : 'ok';
}
export const NOT_NOW: Record<MemberRow['contact'], string | undefined> = {
  ok: undefined, 'no-offers': 'Hasn’t agreed to offers', recent: 'Messaged this week', enough: 'Two messages in 30 days',
};

const URGENCY: Record<Reason['key'], number> = { birthday: 0, anniversary: 1, late: 2, reward: 3, gift: 4, close: 5, second: 6 };

export async function memberList(q: string) {
  await loadOrderingMode();
  const [all, shared] = await Promise.all([guestStore.all(), allSessions()]);
  const members = await Promise.all(all.filter(isMember).map(p => syncVisits(p, shared).catch(() => p)));
  const needle = q.trim().toLowerCase();
  const rows: MemberRow[] = members
    .filter(p => !needle || displayName(p).toLowerCase().includes(needle))
    .map(p => ({ p, know: knowState(p), insight: insight(p) }))
    .map(({ p, know, insight }) => ({ id: p.id, name: displayName(p), know, status: statusOf(know, insight), insight, reason: bringBack(p), contact: contactState(p), lastContact: p.member?.contacts?.at(-1)?.at }));
  const worth = (r: MemberRow) => r.insight.avgBill ?? 0;
  const back = rows.filter(r => r.reason).sort((a, b) =>
    Number(b.contact === 'ok') - Number(a.contact === 'ok') || URGENCY[a.reason!.key] - URGENCY[b.reason!.key] || worth(b) - worth(a));
  rows.sort((a, b) => (b.insight.lastVisit ?? '').localeCompare(a.insight.lastVisit ?? '') || a.name.localeCompare(b.name));
  const counts = rows.reduce<Partial<Record<Status, number>>>((n, r) => ({ ...n, [r.status]: (n[r.status] ?? 0) + 1 }), {});
  const contacted = members.map(cameBack).filter(x => x !== undefined);
  return { rows, back, counts, contacted: contacted.length, returned: contacted.filter(Boolean).length };
}
