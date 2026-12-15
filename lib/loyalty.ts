import { giftThresholdPaise, loyalty } from '@/config/loyalty';
import { type GuestProfile, type LoyaltyCard, guestStore, memberCode } from '@/lib/guests';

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

/** Credits a settled app payment to the payer's card, if they are a member. */
export async function creditPayment(guestId: string | undefined, paise: number, ref: string): Promise<void> {
  if (!guestId) return;
  try {
    const profile = await guestStore.get(guestId);
    if (!profile?.loyalty) return;
    addSpend(profile.loyalty, paise, ref);
    await guestStore.save(profile);
  } catch (error) {
    console.error('[loyalty] could not credit payment', ref, error);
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
    rewardsAvailable: card.rewardsAvailable,
    rewardsRedeemed: card.rewardsRedeemed,
    joinedAt: card.joinedAt,
  };
}

/** Demo-only bill tester: on unless ordering is live or LOYALTY_DEMO=off. */
export function demoEnabled(): boolean {
  return process.env.ORDERING_MODE !== 'live' && process.env.LOYALTY_DEMO !== 'off';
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
