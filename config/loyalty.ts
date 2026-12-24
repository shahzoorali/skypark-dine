/**
 * Skypark loyalty card rules. Change these, not the code.
 *
 * Spend-based: every rupee paid through the app (final paid amount, taxes
 * included) fills coffee cups. Fill them all to unlock a gift; the guest
 * scratches it to reveal their reward. Nothing expires.
 *
 * The scratch-card reward is a fixed amount for now; an admin control for
 * prizes is planned to replace `scratchReward`.
 */
export const loyalty = {
  /** Rupees of spend that fill one cup. */
  cupValue: 1000,
  /** Cups on a card; filling them all unlocks the gift (cups × value = ₹5,000). */
  cups: 5,
  /** What the scratch card reveals. */
  scratchReward: { amount: 1000, label: '₹1,000 off your bill' },
  /**
   * New members must give their Instagram name and say they follow @skyparkcafe.
   * Instagram can't confirm it to us. Set to false to make the step optional
   * (Meta's spam rules are against rewards for follows).
   */
  followRequired: true,
  /** Shown under the card. */
  terms: [
    'Every ₹1,000 you pay through this app fills a cup. Spend over a full card carries on to the next one.',
    'Only bills paid in the app count, for now.',
    'Cups, gifts and rewards never expire.',
    'Show your unlocked reward to our staff to use it. Not valid with other offers or exchangeable for cash.',
  ],
} as const;

/** Spend in paise that unlocks one gift. */
export const giftThresholdPaise = loyalty.cupValue * loyalty.cups * 100;
