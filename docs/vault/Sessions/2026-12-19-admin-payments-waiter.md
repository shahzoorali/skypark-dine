# Session: 2026-12-19 admin phases, Razorpay, legal pages, waiter knowledge

## Done (all pushed to main; last deploy job 64)
- Admin phases 3–6: Guests, AI settings, Menu, Orders (see [[Owner Dashboard]], [[Admin Dashboard Plan]]).
- Razorpay test/live key split: `RAZORPAY_TEST_*` used in mock/off, live keys only in live ([[Payments and Razorpay]]). Both sets are in Amplify (app level).
- Ordering mode switch at /owner/mode (owner only, `LIVE` to confirm); tables keep the mode they opened in ([[Table Ordering]], [[Tables Keep the Mode They Opened In]]). Production is still **mock** (never switched in admin; env ORDERING_MODE=mock).
- Legal pages /terms, /refunds, /contact with business details in `config/business.ts` ([[Privacy Page]]).
- AI waiter knows cafe facts and history (`config/cafeStory.ts`), off-limit topics, Zomato/Swiggy/Instagram as fixed chat links ([[AI Waiter]]). Tested live 19 Dec.

## In progress / next
- Owner to submit Razorpay website verification (login to pay: **No**; terms/refunds/contact/privacy links).
- Both Razorpay webhook secrets are 10 characters; replace with long ones (Razorpay + Amplify).
- Not set yet: `ADMIN_EMAILS`, `LOYALTY_STAFF_PIN`; GSTIN not shown on legal pages.
- Optional: stop the waiter calling dishes "crowd favourites" (only Chicken 65 is known famous).
- Going live: see [[Going Live Checklist]]; switching to live prints real tickets in the kitchen — only with the owner's explicit OK.

## Gotchas learned
- `orderingMode()` is sync and cached; any new code path that depends on the mode must `await loadOrderingMode()` first.
- K3 models reject `temperature`.
- Node 20 here: compile TS test scripts with `tsc --module commonjs` and run as `.cjs`.
- Python with PyMuPDF: run `python -P` (not `-I`, which hides user site-packages).
- Testing the live waiter via `/api/waiter` saves real chats (visible in AI chats, kept 90 days).

## Files touched
`lib/orderingMode.ts`, `lib/orders/index.ts`, `lib/payments/razorpay.ts`, `lib/owner/health.ts`, `app/owner/mode/`, `app/api/owner/mode/`, `components/OwnerMode.tsx`, `config/business.ts`, `config/cafeStory.ts`, `lib/waiter.ts`, `components/AiWaiter.tsx`, `components/LegalPage.tsx`, `app/terms|refunds|contact/`.
