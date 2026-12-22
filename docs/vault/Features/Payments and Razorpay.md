# Payments and Razorpay

- **Code**: `lib/payments/razorpay.ts` (REST, no SDK), flow in `lib/orders/index.ts` (`startPayment`, `confirmPayment`, `markPaid`, `simulatePayment`).
- **Routes**: `/api/payments/start` → Razorpay order · `/confirm` (checkout signature check) · `/webhook` (`RAZORPAY_WEBHOOK_SECRET`) · `/simulate` (demo only).
- Split bill: a guest can pay part (`amountPaise`); `remainingPaise` tracks the rest.
- Each payment carries the guest id (hidden from public views) so [[Loyalty Card]] spend is credited by `creditPayment` (`lib/loyalty.ts`) — only for signed-in guests.
- **Status**: see "Test and live keys" below; webhook URL to register: `https://app.skyparkcafe.in/api/payments/webhook`. Use `rzp_test_…` keys first.

## Printing a "paid" slip at the counter (not built, 22 Dec 2026)
- PetPooja only gets `bill_settlement` from us; its API as we have it has no print call. Ask PetPooja whether the POS can auto-print on API settlement.
- Otherwise: our own print queue, read by a small program on the POS PC (existing printer), or by a printer that polls a server itself (Epson Server Direct Print).

## Test and live keys (2026-12-19)
- `lib/payments/razorpay.ts` `activeKeys(mode?)` picks by the table's mode (else the app's mode — see [[Table Ordering]], switched on /owner/mode): **live** → `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET`; **mock or off** → `RAZORPAY_TEST_KEY_ID` / `RAZORPAY_TEST_KEY_SECRET` / `RAZORPAY_TEST_WEBHOOK_SECRET`.
- A key of the wrong kind (`rzp_test_` in the live slot, `rzp_live_` in the test slot) counts as **not set**: no online payment (mock mode falls back to the simulated payment). So live keys can sit in Amplify safely while ordering is mock.
- Checkout and webhook signatures are accepted from either set (a payment can finish just after the mode changes); each Razorpay mode has its own webhook and secret.
- Health shows which set is in use, and warns if the webhook secret is under 32 characters.
- Status 19 Dec: live keys and a live webhook secret (short — regenerate) are set at **app level** in Amplify; test keys not yet. Webhook URL in both Razorpay modes: `https://app.skyparkcafe.in/api/payments/webhook`, event `payment.captured` only.
