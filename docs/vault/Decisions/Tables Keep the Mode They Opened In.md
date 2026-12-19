# Tables Keep the Mode They Opened In

- **Date:** 2026-12-19
- **Decision:** The ordering mode can be switched by an owner at /owner/mode (no redeploy). A table that is already open keeps the mode it opened in (`session.mode`) until it closes: its rounds, bill, Razorpay key set and PetPooja settlement all follow that mode. "Off" stops every table at once.
- **Why:** A switch mid-service must never send a test table's rounds to the kitchen or charge it with live keys, nor turn a real table into a test one. Going live is guarded by typed `LIVE` plus a check that live Razorpay and PetPooja settings exist.
- **Replaced:** Mode only from the `ORDERING_MODE` env var (still the default when never switched).
- See [[Table Ordering]], [[Payments and Razorpay]], [[Ordering Stays in Mock Mode]].
