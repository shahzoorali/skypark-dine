# Going Live Checklist

What stands between the POC and real guests (as of Dec 2026):

- [ ] Razorpay keys + webhook ([[Payments and Razorpay]]); test payment end to end.
- [ ] First supervised live order with the kitchen, then `ORDERING_MODE=live` ([[Ordering Stays in Mock Mode]]); confirm PetPooja's callback path.
- [ ] Turn off demo controls: `LOYALTY_DEMO=off`, simulated payment, clear table.
- [ ] `LOYALTY_STAFF_PIN` and `ANTHROPIC_API_KEY` set in Amplify **and** added to the `amplify.yml` whitelist.
- [ ] Real SMS ([[SMS and DLT]]).
- [ ] One card per phone number (uniqueness) — [[Phone Verification]].
- [ ] Replace Swiggy placeholder photos ([[Branding and Icons]]).
- [ ] Table QR codes with `?table=`.
- [ ] Privacy page contact email ([[Privacy Page]]).
- [ ] Daily payments report, monitoring/alerts (incl. `wa.skyparkcafe.in/health`).
- [ ] Production run of [[Guest Storage Migration]].
- [ ] PWA ([[PWA Plan]]).
