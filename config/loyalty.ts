/**
 * Skypark loyalty card rules. Change these, not the code.
 *
 * Stamps are added by staff at the table (PIN on the guest's phone) because
 * the app does not see bills yet. Once ordering or PetPooja bill matching is
 * in, stamps can be added automatically when a bill is settled.
 */
export const loyalty = {
  /** Visits needed to earn one reward. */
  stampsForReward: 6,
  /** What the reward is — shown on the card and to staff. */
  reward: 'A free drink of your choice, up to ₹299',
  /** One stamp per visit: a second stamp is refused inside this window. */
  minHoursBetweenStamps: 3,
  /** Shown under the card. */
  terms: [
    'One stamp per visit, added by our staff when you pay.',
    'Not valid with other offers. Rewards cannot be exchanged for cash.',
    'Your card lives on this phone. Clearing your browser data will lose it.',
  ],
} as const;
