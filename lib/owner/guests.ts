import { giftThresholdPaise } from '@/config/loyalty';
import { guestStore, type GuestProfile } from '@/lib/guests';
import { addSpend } from '@/lib/loyalty';
import { isComplete } from '@/lib/profileCore';

/** Admin views of guests (/owner/guests). Phone numbers are masked unless revealed. */

export type GuestFilter = 'all' | 'signedin' | 'card' | 'complete' | 'memory';
export const FILTERS: Record<GuestFilter, string> = {
  all: 'Everyone', signedin: 'Signed in', card: 'Loyalty card', complete: 'Profile done', memory: 'Memory on',
};

export function maskPhone(e164?: string): string | undefined {
  if (!e164) return;
  return `${e164.slice(0, e164.length - 7)}•••••${e164.slice(-2)}`;
}

export function displayName(p: GuestProfile): string {
  const d = p.details;
  const full = [d?.firstName, d?.lastName].filter(Boolean).join(' ');
  return full || p.account?.name || (p.account ? p.account.email : `Guest ${p.id.slice(0, 8)}`);
}

const spendOf = (p: GuestProfile) => (p.orders ?? []).reduce((n, o) => n + o.total, 0);

function matches(p: GuestProfile, f: GuestFilter) {
  switch (f) {
    case 'signedin': return !!p.account;
    case 'card': return !!p.loyalty;
    case 'complete': return isComplete(p.details ?? {});
    case 'memory': return p.memory?.consent?.yes === true;
    default: return true;
  }
}

export interface GuestRow {
  id: string; name: string; email?: string; signedIn: boolean; card: boolean; complete: boolean; memory: boolean;
  visits: number; firstSeen: string; lastSeen: string; orders: number; spend: number;
}

export async function guestList(q: string, filter: GuestFilter) {
  const all = await guestStore.all();
  const needle = q.trim().toLowerCase();
  const digits = needle.replace(/\D/g, '');
  const rows: GuestRow[] = all
    .filter(p => matches(p, filter))
    .filter(p => {
      if (!needle) return true;
      const phone = p.details?.phone?.e164 ?? '';
      // A phone search matches only a full number, so numbers can't be fished for digit by digit.
      if (digits.length >= 10 && phone.endsWith(digits)) return true;
      return [displayName(p), p.account?.email ?? '', p.id].some(s => s.toLowerCase().includes(needle));
    })
    .map(p => ({
      id: p.id, name: displayName(p), email: p.account?.email, signedIn: !!p.account, card: !!p.loyalty,
      complete: isComplete(p.details ?? {}), memory: p.memory?.consent?.yes === true,
      visits: p.visits, firstSeen: p.createdAt, lastSeen: p.lastSeenAt, orders: p.orders?.length ?? 0, spend: spendOf(p),
    }))
    .sort((a, b) => b.lastSeen.localeCompare(a.lastSeen));
  const counts = Object.fromEntries((Object.keys(FILTERS) as GuestFilter[]).map(f => [f, all.filter(p => matches(p, f)).length])) as Record<GuestFilter, number>;
  return { rows, counts };
}

export type Adjustment =
  | { kind: 'spend'; rupees: number; reason: string }
  | { kind: 'reward'; change: 1 | -1; reason: string };

/** Owner/manager loyalty correction. Returns an error message, or undefined when done. */
export async function adjustLoyalty(guestId: string, adj: Adjustment, by: string): Promise<string | undefined> {
  let error: string | undefined;
  const done = await guestStore.update(guestId, p => {
    error = undefined; // the update can run again after a conflicting save
    const card = p.loyalty;
    if (!card) { error = 'This guest has no loyalty card.'; return; }
    const at = new Date().toISOString();
    const note = `${by}: ${adj.reason}`.slice(0, 200);
    if (adj.kind === 'spend') {
      const paise = Math.round(adj.rupees * 100);
      if (paise > 0) {
        addSpend(card, paise, `admin-${Date.now()}`);
        card.history[card.history.findLastIndex(h => h.type === 'spend')].note = note;
      } else {
        const take = -paise, have = card.spendPaise ?? 0;
        // Spend that already unlocked a gift can't be taken back here; only the current card's.
        if (take > have) { error = `Only ₹${Math.floor(have / 100)} is on the current card, so at most that can be removed.`; return; }
        card.spendPaise = (card.spendPaise ?? 0) - take;
        card.totalSpendPaise = Math.max(0, (card.totalSpendPaise ?? 0) - take);
        card.history.push({ type: 'adjust', at, paise: -take, note });
      }
    } else if (adj.change === 1) {
      card.rewardsAvailable += 1;
      card.history.push({ type: 'reward', at, note });
    } else {
      if (card.rewardsAvailable < 1) { error = 'No reward to remove.'; return; }
      card.rewardsAvailable -= 1;
      card.history.push({ type: 'adjust', at, note: `removed a reward — ${note}` });
    }
    card.history = card.history.slice(-200);
    return true;
  });
  if (done === undefined && !error) return 'Guest not found.';
  return error;
}

export const cardRupees = (p: GuestProfile) => ({
  spend: Math.floor((p.loyalty?.spendPaise ?? 0) / 100),
  total: Math.floor((p.loyalty?.totalSpendPaise ?? 0) / 100),
  perGift: giftThresholdPaise / 100,
});
