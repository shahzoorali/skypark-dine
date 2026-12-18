# Ordering Stays in Mock Mode

**Decision**: production runs `ORDERING_MODE=mock`. Switching to `live` needs the owner's explicit go-ahead.
**Why**: PetPooja has no sandbox — every live test prints a real KOT in the kitchen and touches the real till; the callback path is unverified and Razorpay keys aren't in yet. See [[Table Ordering]], [[Going Live Checklist]].
