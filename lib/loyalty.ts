import { orderingMode } from '@/lib/orderingMode';
import { giftThresholdPaise, loyalty } from '@/config/loyalty';
import { type CardPersonal, type GuestProfile, type LoyaltyCard, guestStore, memberCode } from '@/lib/guests';

export function newCard(): LoyaltyCard {
  return { joinedAt: new Date().toISOString(), spendPaise: 0, totalSpendPaise: 0, giftsToOpen: 0, rewardsAvailable: 0, rewardsRedeemed: 0, history: [] };
}

/** Adds spend to a card; every full card's worth unlocks a gift, the rest carries over. */
export function addSpend(card: LoyaltyCard, paise: number, ref?: string): number {
  if (!(paise > 0)) return 0;
  if (ref && card.history.some(h => h.type === 'spend' && h.ref === ref)) return 0;
  const at = new Date().toISOString();
  let spend = (card.spendPaise ?? 0) + Math.round(paise);
  let gifts = 0;
  while (spend >= giftThresholdPaise) {
    spend -= giftThresholdPaise;
    gifts++;
  }
  card.spendPaise = spend;
  card.totalSpendPaise = (card.totalSpendPaise ?? 0) + Math.round(paise);
  card.giftsToOpen = (card.giftsToOpen ?? 0) + gifts;
  card.history.push({ type: 'spend', at, paise: Math.round(paise), ref });
  for (let i = 0; i < gifts; i++) card.history.push({ type: 'gift', at });
  card.history = card.history.slice(-200);
  return gifts;
}

/** Credits a settled app payment to the payer's card, if they are a member. True once it is on the card. */
export async function creditPayment(guestId: string | undefined, paise: number, ref: string): Promise<boolean> {
  if (!guestId) return false;
  try {
    return Boolean(await guestStore.update(guestId, profile => {
      if (!profile.loyalty || !profile.account) return false;
      addSpend(profile.loyalty, paise, ref);
      return true;
    }));
  } catch (error) {
    console.error('[loyalty] could not credit payment', ref, error);
    return false;
  }
}

export function cardView(profile: GuestProfile) {
  const card = profile.loyalty!;
  return {
    member: true,
    code: memberCode(profile),
    ...rules(),
    spend: Math.floor((card.spendPaise ?? 0) / 100),
    totalSpend: Math.floor((card.totalSpendPaise ?? 0) / 100),
    giftsToOpen: card.giftsToOpen ?? 0,
    /** Full cards (every ₹5,000) completed so far. */
    cardsCompleted: Math.floor((card.totalSpendPaise ?? 0) / giftThresholdPaise),
    personal: card.personal ?? {},
    rewardsAvailable: card.rewardsAvailable,
    rewardsRedeemed: card.rewardsRedeemed,
    joinedAt: card.joinedAt,
  };
}

/**
 * Demo-only bill tester: on by default for this demo build. Turn it off with
 * LOYALTY_DEMO=off; it is never available once ordering is live.
 */
export function demoEnabled(): boolean {
  return process.env.LOYALTY_DEMO !== 'off' && orderingMode() !== 'live';
}

export function rules() {
  return {
    demo: demoEnabled(),
    cupValue: loyalty.cupValue,
    cups: loyalty.cups,
    reward: loyalty.scratchReward.label,
    rewardAmount: loyalty.scratchReward.amount,
    terms: [...loyalty.terms],
  };
}

/** Cleans what a guest typed for the back of their card; returns an error message or the clean details. */
export function cleanPersonal(input: unknown): CardPersonal | string {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const handle = (v: unknown) => text(v).replace(/^@/, '').replace(/^https?:\/\/(www\.)?[^/]+\/(in\/)?/i, '').replace(/\/+$/, '');
  const out: CardPersonal = {};

  const name = text(raw.name).replace(/\s+/g, ' ');
  if (name.length > 40) return 'Please keep your name under 40 characters.';
  if (name) out.name = name;

  const birthday = text(raw.birthday);
  if (birthday) {
    const d = new Date(`${birthday}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday) || Number.isNaN(d.getTime()) || d.getTime() > Date.now() || d.getUTCFullYear() < 1900) {
      return 'Please pick a valid birthday.';
    }
    out.birthday = birthday;
  }

  const ig = handle(raw.instagram);
  if (ig && !/^[A-Za-z0-9._]{1,30}$/.test(ig)) return 'That Instagram handle doesn\u2019t look right.';
  if (ig) out.instagram = ig;
  const x = handle(raw.x);
  if (x && !/^[A-Za-z0-9_]{1,15}$/.test(x)) return 'That X handle doesn\u2019t look right.';
  if (x) out.x = x;
  const li = handle(raw.linkedin);
  if (li && !/^[A-Za-z0-9-]{3,100}$/.test(li)) return 'That LinkedIn profile doesn\u2019t look right.';
  if (li) out.linkedin = li;
  return out;
}
