# Skypark Dine-in — Project vault

The dine-in web app for **Skypark Cafe** (Banjara Hills, Hyderabad). Guests scan a table QR, browse the PetPooja menu, ask an AI waiter, order to the kitchen, pay the bill (Razorpay), and collect a spend-based loyalty card after signing in with Google and finishing a short profile. Also carries community surfaces (ravist events and radio, All That merch, shorts, shoutouts) and an owner dashboard. Next.js 16 on AWS Amplify (Mumbai) at **https://app.skyparkcafe.in**, with a small WhatsApp-check service on an EC2 box.

Start with [[Architecture]].

## Apps
- [[Web App]] — the Next.js app (everything guest- and owner-facing)
- [[WhatsApp Check Service]] — `wa.skyparkcafe.in` on EC2 (Baileys)

## Features
- [[Menu and PetPooja]] · [[Table Ordering]] · [[Location Lock]] · [[Payments and Razorpay]] · [[Slip Printer]]
- [[Guests and Storage]] · [[Google Sign-in]] · [[Profile Journey]] · [[Phone Verification]]
- [[Member Profiles]] · [[Loyalty Card]] · [[Taste and Recommendations]] · [[AI Waiter]] · [[Dish Pages]]
- [[Radio]] · [[Events]] · [[Merchandise]] · [[Community Placeholders]] · [[Instagram Reels]] · [[Shoutouts]]
- [[Owner Dashboard]] · [[Admin Dashboard Plan]] · [[Privacy Page]] · [[Branding and Icons]] · [[PWA Plan]]

## Runbooks
- [[Local Dev]] · [[Deploy]] · [[Secrets and Env]]
- [[Guest Storage Migration]] · [[WhatsApp Service Ops]] · [[SMS and DLT]]
- [[Going Live Checklist]] · [[Server Logs]] · [[AWS Resources]]

## Decisions
- [[Amplify over Vercel]] · [[DynamoDB Document Store]] · [[One Record per Guest]]
- [[Google Sign-in Without a Library]] · [[Loyalty Needs Sign-in and Profile]] · [[Loyalty Needs an Instagram Follow]]
- [[Baileys for WhatsApp Check]] · [[Ordering Stays in Mock Mode]] · [[Menu Changes Are Reviewed, Not Published]] · [[Finished Tables Move to Their Own Records]] · [[Tables Keep the Mode They Opened In]] · [[Live Table Sync over AppSync Events]] · [[Social Profiles Are Pasted, Not Connected]] · [[One Razorpay Order per Bill]] · [[Pay Bill Has an Undo, Not a Question]] · [[Ordering Only at the Cafe]] · [[Admin Has Its Own Design]] · [[Member Visits Come From the App Only]]

## Sessions
- [[2026-12-23-guest-ux-audit]] — latest: guest UX and payment audit; payment fixes done, friction list open
- [[2026-12-19-admin-payments-waiter]] — handoff
- [[Templates/Session|Session template]] — copy into `Sessions/` for handoffs.

## Existing repo docs
| File | Status |
|---|---|
| `README.md` | **Outdated**: says Vercel and `dine.skyparkcafe.in`, Phase 1 view-only. Menu/photography sections still accurate. |
| `HANDOFF.md` | **Historical** (2026-09-25). PetPooja menu API findings still useful; ordering/hosting sections superseded. |
| `AGENTS.md` / `CLAUDE.md` | Current: Next.js 16 has breaking changes; read `node_modules/next/dist/docs/`. |
