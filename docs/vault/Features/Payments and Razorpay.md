# Payments and Razorpay

- **Code**: `lib/payments/razorpay.ts` (REST, no SDK), flow in `lib/orders/index.ts` (`startPayment`, `confirmPayment`, `markPaid`, `simulatePayment`).
- **Routes**: `/api/payments/start` → Razorpay order · `/confirm` (checkout signature check) · `/webhook` (`RAZORPAY_WEBHOOK_SECRET`) · `/simulate` (demo only).
- Split bill: a guest can pay part (`amountPaise`); `remainingPaise` tracks the rest.
- Each payment carries the guest id (hidden from public views) so [[Loyalty Card]] spend is credited by `creditPayment` (`lib/loyalty.ts`) — only for signed-in guests.
- **Status**: see "Test and live keys" below; webhook URL to register: `https://app.skyparkcafe.in/api/payments/webhook`. Use `rzp_test_…` keys first.

## Printing a "paid" slip at the counter: see [[Slip Printer]]
- PetPooja only gets `bill_settlement` from us; its API as we have it has no print call. Asked PetPooja whether the POS can auto-print on API settlement.
- PetPooja's reply (passed on by the owner, 23 Dec 2026): `request_bill` locks the table and the bill prints at the POS, before settlement; the counter can then settle it by choosing the payment type. They did not say whether anything can print after `bill_settlement`, so treat it as no. That printed bill is made before payment, so it is not proof of payment.
- Idea, not decided: stop calling `bill_settlement` and have staff settle app-paid bills on the POS with an "online" payment type. Fixes the Cash label, but staff must be told reliably which tables are paid.

## Test and live keys (2026-12-19)
- `lib/payments/razorpay.ts` `activeKeys(mode?)` picks by the table's mode (else the app's mode — see [[Table Ordering]], switched on /owner/mode): **live** → `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET`; **mock or off** → `RAZORPAY_TEST_KEY_ID` / `RAZORPAY_TEST_KEY_SECRET` / `RAZORPAY_TEST_WEBHOOK_SECRET`.
- A key of the wrong kind (`rzp_test_` in the live slot, `rzp_live_` in the test slot) counts as **not set**: no online payment (mock mode falls back to the simulated payment). So live keys can sit in Amplify safely while ordering is mock.
- Checkout and webhook signatures are accepted from either set (a payment can finish just after the mode changes); each Razorpay mode has its own webhook and secret.
- Health shows which set is in use, and warns if the webhook secret is under 32 characters.
- Status 19 Dec: live keys and a live webhook secret (short — regenerate) are set at **app level** in Amplify; test keys not yet. Webhook URL in both Razorpay modes: `https://app.skyparkcafe.in/api/payments/webhook`, event `payment.captured` only.

## Safe retries (23 Dec 2026)
- Why: [[One Razorpay Order per Bill]].
- `/api/payments/status` → `paymentState()`: `paid` / `processing` / `open` / `unknown`, asked of Razorpay. `open` also ends that phone's hold on the bill. A UPI payment still `created` counts as processing for 2 minutes.
- Phone (`components/Ordering.tsx`): the payment is saved in localStorage (`skypark.paying`) before checkout opens. `checkPayment()` keeps asking after checkout closes, a dropped connection or a reload; there is no Pay button meanwhile. After 25 s it says to show staff.
- Other phones see "Someone at your table is paying" (`SessionView.paying`), re-read every 8 s.
- `markPaid` settles with PetPooja only for the payment that completes an open bill.
- Not yet tried with real Razorpay checkout (test keys) or a UPI app.
