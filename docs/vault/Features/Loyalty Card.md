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
`claim` · `join` · `scratch` (gift → reward) · `redeem` (staff PIN `LOYALTY_STAFF_PIN`, 5 wrong tries per 15 min lockout) · `personal` (card back: name, socials; its birthday is saved to `profile.details.birthday`) · `demo-spend` (pretend bill; on unless `LOYALTY_DEMO=off`, never when ordering is live).

## Birthday: one copy
- The birthday (day + month, no year) lives only in `profile.details.birthday`, which also drives the birthday treat. `cardView` shows it on the card back and the card's Edit form changes that same value, with the picker shared with the [[Profile Journey]] (`components/DayMonth.tsx`).
- Until 23 Dec 2026 the card kept its own `personal.birthday` (full date), never filled at signup, so Edit showed an empty birthday. Old stored values are ignored.

## Card designs
- Members pick one of eight looks under the card ("Change card design"): Platinum (default), After Dark, Golden Hour, Red Chilli, Dance Floor, Terrace, Open Sky, Latte. Front and back change together.
- List in `lib/cardDesigns.ts`, looks in `app/cards.css` (`data-design`), picker in `components/CardDesigns.tsx`. Saved as `loyalty.design` on the guest by `POST /api/loyalty { action: 'design', design }`, so it follows their Google account. Unknown values fall back to Platinum.
- Patterns in `public/cards/*.svg` are our own drawings, made by `node scripts/card-patterns.mjs`. The recipe (gradient + faint pattern + grain) was learned from a bank card Sketch file; none of its artwork is used, as its licence isn't known.
- To add a design: one line in `lib/cardDesigns.ts` and one `[data-design]` rule in `app/cards.css`. Check the small text is readable on both faces.

## Card photo
- **Edit** is on both faces of the card; the form opens under the card and scrolls into view.
- Picking a photo opens `components/PhotoCropper.tsx`: drag to move, zoom 1-4x (slider, buttons, pinch), turn by 90 degrees, straighten up to 45 degrees either way, reset. No library.
- Saved as a 320 px JPEG in localStorage (`sp_card_photo`), on that phone only. The original isn't kept, so adjusting again means picking the photo again.
- The photo always covers the **circle**, not the square around it: a tilted photo can have white corners, so show it round.

## Social profiles on the card back
- `lib/socials.ts` (`cleanSocial`) is used by the form and the server: it takes an @name, a profile link (with share codes, with or without https) or shared text with a link, and keeps only the profile name. Links from another site and post/reel/company links are refused with a clear message.
- Each field has **Open** (the app or site), **Paste** (reads the clipboard; the phone may ask first) and **Check it's you** (opens the profile). Why not a login: [[Social Profiles Are Pasted, Not Connected]].

## Risks
- `LOYALTY_STAFF_PIN` is **not set on Amplify and not in the `amplify.yml` whitelist** → redeeming returns "Staff PIN is not set up yet" in production.
- Demo bill buttons are on in production.
