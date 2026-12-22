# Going Live Checklist

What stands between the POC and real guests (as of Dec 2026):

- [ ] Razorpay keys + webhook ([[Payments and Razorpay]]); test payment end to end.
- [ ] First supervised live order with the kitchen, then `ORDERING_MODE=live` ([[Ordering Stays in Mock Mode]]); confirm PetPooja's callback path.
- [ ] Turn off demo controls: `LOYALTY_DEMO=off`, simulated payment, clear table.
- [ ] `LOYALTY_STAFF_PIN` set in Amplify (now whitelisted in `amplify.yml`).
- [ ] Amplify compute role `skypark-dine-compute` allowed to invoke Kimi on Bedrock (see [[AI Waiter]]).
- [ ] Real SMS ([[SMS and DLT]]).
- [ ] One card per phone number (uniqueness) — [[Phone Verification]].
- [ ] Replace Swiggy placeholder photos ([[Branding and Icons]]).
- [ ] Table QR codes with `?table=`.
- [ ] Privacy page contact email ([[Privacy Page]]).
- [ ] Daily payments report, monitoring/alerts (incl. `wa.skyparkcafe.in/health`).
- [ ] Production run of [[Guest Storage Migration]].
- [ ] PWA ([[PWA Plan]]).
- [ ] Test the [[Location Lock]] at the farthest indoor tables ("Check where I am" on /owner/mode), then turn it on. Show staff where the daily code is (/owner/live).
- [ ] Print new table QR codes from **/owner/tables** (each link has its `k=` code), put them on every table, then set `TABLE_KEY_REQUIRED=1` on Amplify and redeploy.
- [ ] Renew the AppSync Events API key before 2027-12-20 (see [[Live Table Sync over AppSync Events]]).
