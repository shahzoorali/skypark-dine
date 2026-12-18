# Payments and Razorpay

- **Code**: `lib/payments/razorpay.ts` (REST, no SDK), flow in `lib/orders/index.ts` (`startPayment`, `confirmPayment`, `markPaid`, `simulatePayment`).
- **Routes**: `/api/payments/start` → Razorpay order · `/confirm` (checkout signature check) · `/webhook` (`RAZORPAY_WEBHOOK_SECRET`) · `/simulate` (demo only).
- Split bill: a guest can pay part (`amountPaise`); `remainingPaise` tracks the rest.
- Each payment carries the guest id (hidden from public views) so [[Loyalty Card]] spend is credited by `creditPayment` (`lib/loyalty.ts`) — only for signed-in guests.
- **Status**: Razorpay keys **not yet provided**; webhook URL to register: `https://app.skyparkcafe.in/api/payments/webhook`. Use `rzp_test_…` keys first.
