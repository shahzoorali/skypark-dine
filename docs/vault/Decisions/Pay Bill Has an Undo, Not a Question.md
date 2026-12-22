# Decision: Pay Bill Has an Undo, Not a Question
Date: 2026-12-23
Status: accepted

## Context
Paying took four taps. Asking for the bill stops app orders for the whole table, so a "Ready for the bill?" question guarded it.
## Decision
"Pay bill" starts a 5-second countdown with Undo, on the phone only; the till is asked when it ends. The loyalty sign-in moved to after payment.
## Consequences
Two taps instead of four, but every guest waits 5 seconds more. Undo is not possible once the till has been asked. The paid bill must be claimable after sign-in: see [[Loyalty Card]].
