# Loyalty Card

Spend-based: every ₹1,000 paid through the app fills one cup; 5 cups unlock a scratch-card gift worth ₹1,000 off. Nothing expires. Rules in `config/loyalty.ts` (`giftThresholdPaise`, cups, reward), logic `lib/loyalty.ts` (`addSpend`, `creditPayment`, `cardView`, `newCard`, `cleanPersonal`), API `/api/loyalty`, UI `components/Loyalty.tsx` (teaser, thank-you page offer, card with flip side, scratch card, staff redeem).

## Gate ([[Loyalty Needs Sign-in and Profile]])
- Signed out → locked greyed card + "Sign in to unlock" 3-tile teaser; Google button returns to the [[Profile Journey]].
- Signed in, profile unfinished → "Almost there" → Finish my profile. **Existing cards are locked too** until the profile is done (still saved, still credited by payments).
- Card is created when the required profile steps finish (`ensureCard`).
- Every POST action requires sign-in and a finished profile.

## Joining after paying
- The sign-in offer is on /thanks (`JoinAfterPaying`), not the pay screen.
- The phone sends a private random code with its payment (`skypark.claim`, saved as `claim` on the payment, never returned by the API). When a member opens /loyalty, action `claim` puts that phone's paid, uncredited payments on the card, once (`claimPayments` in `lib/orders`, `credited` on the payment).
- Works for 12 h, while the table is still in the shared doc.

## Actions
`claim` · `join` · `scratch` (gift → reward) · `redeem` (staff PIN `LOYALTY_STAFF_PIN`, 5 wrong tries per 15 min lockout) · `personal` (card back: name, birthday, socials) · `demo-spend` (pretend bill; on unless `LOYALTY_DEMO=off`, never when ordering is live).

## Risks
- `LOYALTY_STAFF_PIN` is **not set on Amplify and not in the `amplify.yml` whitelist** → redeeming returns "Staff PIN is not set up yet" in production.
- Demo bill buttons are on in production.
