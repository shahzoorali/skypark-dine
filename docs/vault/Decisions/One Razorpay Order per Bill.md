# Decision: One Razorpay order per bill
Date: 2026-12-23
Status: accepted

## Context
A dropped connection after paying, or two phones at one table, could charge a bill twice: every Pay tap made a new Razorpay order.

## Decision
- Every phone and every retry reuses the bill's unpaid Razorpay order (same amount). Razorpay's docs: one successful payment per order, and a late second one is refunded automatically.
- One phone pays at a time: `payLock` on the table session, 6 minutes (checkout closes itself after 5).
- Before any new try, and after checkout closes, the server asks Razorpay (`GET /v1/orders/{id}/payments`). If Razorpay can't be reached, a retry is refused rather than risked.

## Consequences
- If the till changes the bill total mid-payment, a new order is needed; an overpaid or late payment is flagged under issues in `/owner/orders`, and refunds stay manual.
- The docs don't say what happens when two attempts on one order run at the same instant; the lock covers that.
- See [[Payments and Razorpay]].
