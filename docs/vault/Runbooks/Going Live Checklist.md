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

## Seen on the live site, 25 Dec 2026
- `/api/orders?table=1` (no table code) answers `mode: live`, `pay: razorpay`: ordering is **already live**, and table codes are not required yet. Not checked: whether the [[Location Lock]] is on.
- Home page demo parts are gone ([[Community Placeholders]]). The loyalty "add a bill" tester is off because the mode is live.
- Health checks `SMS_MODE` for `live`, but texts are sent only when it is `aws` (`lib/profile.ts`).
- The owner reports (25 Dec 2026) that these were tested and work: table QR codes, location lock, a supervised real order and payment, staff PIN, slip printer, and recording app payments at the counter.
