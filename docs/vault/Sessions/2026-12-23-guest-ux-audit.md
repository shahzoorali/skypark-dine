# Session: 2026-12-23 guest UX and payment audit

Walked on localhost at 375×812 (test mode, simulated payment). **Bugs 1–6 fixed the same day** (uncommitted when written); the friction list is not started. Related: [[Table Ordering]], [[Payments and Razorpay]].

## Bugs, by priority
1. **Can pay twice after a dropped connection.** If `/api/payments/confirm` fails after Razorpay took the money, the sheet shows the raw error ("Failed to fetch") and an active Pay button (`pay()` in `components/Ordering.tsx`). Reproduced with a stubbed checkout.
2. **Two phones can pay the same bill.** `startPayment` makes a new Razorpay order each time and ignores one in progress; `markPaid` records a second payment, with no overpaid flag in admin (`lib/owner/orders.ts`). From code.
3. **Thank-you text is off screen** when the "How was your food?" row has several dishes: the `.thanks` grid column grows to the row's width. Checked fix: `.thanks { grid-template-columns: minmax(0, 1fr) }`.
4. **Table is lost** on /loyalty, /orders, /profile, /memory: links carry no `?table=`, so coming back Home has no Add buttons or order bar. The pay sheet itself links to /loyalty.
5. **"Bill requested" has no way out**: no timeout, retry or "pay at counter" line; live mode has no polling if the socket is down.
6. **Before setting `TABLE_KEY_REQUIRED=1`**: `placeOrder` and `askForBill` return `viewFor(table)` without the code, so the reply would be `enabled: false` and the order bar would vanish after ordering. From code.

## Friction
- ~~Pay is below the fold after 3 rounds (y=1023 on an 812 px screen); rounds are listed above the bill~~ Fixed: Pay stays at the bottom of the sheet.
- ~~4 taps from menu to Razorpay~~ Fixed: two taps with undo ([[Pay Bill Has an Undo, Not a Question]]).
- Home: radio takes 244 px; menu starts at 549 px. /menu: about 290 px of bars before the first dish; 222 dishes, 30 sections, 32,690 px long.
- Bottom bars take 127 px once there is a cart.

## Small guest bugs fixed (23 Dec, second pass)
- Search on a section page covers the whole menu, that section first (`searchIn` in `MenuSections`).
- AI waiter explains ordering in the app when the guest has a table and ordering is on, else says to tell staff (per-request context in `app/api/waiter/route.ts`, so the prompt cache holds).
- Name and mobile stay in the tab until the bill is paid (`skypark.who`, sessionStorage).
- "How was your food?" is hidden on the home page while the table has rounds; it shows on /thanks.
- Table number always shows in the menu header; "1 dish"; rating text aligned.
- Test tip: a loaded page can keep a hidden streamed copy of `<main>`; pick visible elements in scripts.

## Not tested
- Real Razorpay checkout, UPI app switching, a real till bill, iPhone Safari.
