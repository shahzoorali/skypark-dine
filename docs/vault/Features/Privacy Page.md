# Privacy Page

`/privacy` (`app/privacy/page.tsx`), DPDP-style: what is collected (anonymous profile, Google sign-in, loyalty profile fields, phone check, orders, loyalty, reviews and waiter questions), why, processors (PetPooja, Razorpay, Google, AWS Mumbai incl. SMS, WhatsApp check, Bedrock for the AI waiter), waiter memory with a link to `/memory`, retention, choices, cookies. Linked from the homepage footer, the account bar and the Google consent screen.

**Gap**: contact is "ask our staff" — add a contact email when the café has one. Update this page whenever a new kind of data is collected.

## Terms, refunds and contact (added 2026-12-19, for Razorpay website verification)
- `/terms`, `/refunds` (refund and cancellation, incl. "we don't deliver"), `/contact`; shared frame `components/LegalPage.tsx` with links to all four policies, also in the home page footer (`LegalLinks`).
- Business details (legal name, address, phone, email, hours, GSTIN) live **only** in `config/business.ts`; empty fields are hidden. Razorpay needs real name, address, phone and email there before verification.
- Loyalty terms on `/terms` come from `config/loyalty.ts` (the old "card lives on this phone" line is skipped).
- Fixed: `.legal h1` had no colour, so page titles (incl. Privacy) were dark on dark.
- Razorpay form: "Does your website require login to pay?" → **No** (paying a table bill needs no sign-in).

- 19 Dec: `config/business.ts` filled (legal name BK SKYPARK, Road No. 12 address, pincode, phone, email, hours). GSTIN still empty (line hidden).
