import { guestStore, type GuestProfile } from '@/lib/guests';
import { CONTACTS_PER_30_DAYS, bringBack, cameBack, insight, isMember, justContacted, knowState, recentContacts, syncVisits, type Insight, type KnowState, type Reason, type Stage } from '@/lib/member';
import { loadOrderingMode } from '@/lib/orderingMode';
import { allSessions } from '@/lib/orders/store';
import { displayName } from '@/lib/owner/guests';

/** Admin: loyalty members, how they are doing, and who to bring back. */

export interface MemberRow {
  id: string;
  name: string;
  know: KnowState;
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
    .map(p => ({ id: p.id, name: displayName(p), know: knowState(p), insight: insight(p), reason: bringBack(p), contact: contactState(p), lastContact: p.member?.contacts?.at(-1)?.at }));
  const worth = (r: MemberRow) => r.insight.avgBill ?? 0;
  const back = rows.filter(r => r.reason).sort((a, b) =>
    Number(b.contact === 'ok') - Number(a.contact === 'ok') || URGENCY[a.reason!.key] - URGENCY[b.reason!.key] || worth(b) - worth(a));
  rows.sort((a, b) => (b.insight.lastVisit ?? '').localeCompare(a.insight.lastVisit ?? '') || a.name.localeCompare(b.name));
  const stages = rows.reduce<Partial<Record<Stage, number>>>((n, r) => ({ ...n, [r.insight.stage]: (n[r.insight.stage] ?? 0) + 1 }), {});
  const contacted = members.map(cameBack).filter(x => x !== undefined);
  return { rows, back, stages, contacted: contacted.length, returned: contacted.filter(Boolean).length };
}
