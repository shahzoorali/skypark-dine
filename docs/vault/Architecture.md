# Architecture

```
 Guest phone (QR at table)                     Owner (laptop/phone)
        │                                              │
        ▼                                              ▼
 https://app.skyparkcafe.in  ── AWS Amplify (ap-south-1, app dwzhgpn5a6cs0, branch main)
   Next.js 16 App Router, SSR on Amplify compute
   ├─ pages: / · /menu · /menu/[category] · /dish/[slug] · /loyalty · /profile
   │         /merch/[slug] · /privacy · /owner · /owner/login
   └─ app/api/*  (server-only; holds every secret)
        │
        ├── DynamoDB  skypark-dine-docs (pk) ── [[DynamoDB Document Store]]
        │     guest/<id>, guest-sub/<sub>, orders.json, reviews.json …
        ├── PetPooja  menu API + DineIn order API ── [[Menu and PetPooja]], [[Table Ordering]]
        ├── Razorpay  orders + webhook ── [[Payments and Razorpay]]
        ├── Google OAuth (code flow) ── [[Google Sign-in]]
        ├── Bedrock Kimi K3, Mumbai (AI waiter) ── [[AI Waiter]]
        ├── AWS SNS us-east-1 (SMS codes) ── [[SMS and DLT]]
        ├── https://wa.skyparkcafe.in  (EC2 65.0.48.45, nginx → node :3870) ── [[WhatsApp Check Service]]
        ├── ravist.in/hyd (events, scraped RSC payload) + stream.ravist.in (radio)
        └── allthatshop.in (merch, scraped __NEXT_DATA__)
```

## Key facts
- **Hosting**: Amplify SSR. Console env vars reach the server only through the `amplify.yml` whitelist that writes `.env.production` at build. See [[Secrets and Env]].
- **DNS**: Route 53 zone `skyparkcafe.in` in the same AWS account. `app` → Amplify (custom domain), `wa` → EC2 A record.
- **Data**: JSON documents in DynamoDB (locally `./data/`). Guests are one record each since the [[One Record per Guest]] change.
- **Mode switches**: `MENU_SOURCE` (mock/petpooja), `ORDERING_MODE` (mock/live), `SMS_MODE` (test/aws), `LOYALTY_DEMO`.
- **Code map**: `app/` routes and pages · `components/` UI · `lib/` server logic · `config/` flags and loyalty rules · `content/` dish copy, ingredients · `scripts/` one-offs · `public/` brand, icons, food photos.
- Next.js 16 differs from older versions: route `params`/`searchParams` are Promises; check `node_modules/next/dist/docs/` before using an API.
