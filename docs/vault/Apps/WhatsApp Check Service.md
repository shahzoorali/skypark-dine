# WhatsApp Check Service

Tells the app whether a phone number is on WhatsApp, **without sending any message**. Unofficial: uses Baileys (`@whiskeysockets/baileys`) logged in as a linked WhatsApp Web device on a **spare** number. See [[Baileys for WhatsApp Check]].

- **Where**: EC2 `65.0.48.45` (Mumbai, Ubuntu 24.04, shared with other sites), folder `/home/ubuntu/shahzoor/wa.skyparkcafe.in/`. The source is **not in this repo**; it lives only on the server (`server.mjs`, `package.json`, `ecosystem.config.cjs`).
- **Process**: pm2 app `wa-skyparkcafe`, Node 20 with `--env-file=.env`, `max_memory_restart 250M`. Listens on `127.0.0.1:3870`.
- **Public**: nginx site `/etc/nginx/sites-available/wa.skyparkcafe.in.conf`, HTTPS via certbot (Let's Encrypt), Route 53 A record `wa.skyparkcafe.in`.
- **Auth**: `WA_CHECK_TOKEN` in the server `.env` (chmod 600); the same value is in Amplify. Login session in `./auth/` (multi-file auth state) — treat as a secret.

## Endpoints
- `GET /health` → `{ connected }`
- `POST /check {phone}` (Bearer token) → `{ onWhatsApp }`
- `GET /link?token=…` → QR page to link the phone (only while not linked)

## Safeguards
Results cached 30 days in memory · global cap 10 lookups/min · 0.4–1.6 s random delay · serialized queue. The app also caps 5 lookups per guest per hour ([[Phone Verification]]). If the service is down or busy the app falls back to an SMS code.

## Known gaps
- In-memory cache never evicts old entries (slow growth).
- `/link?token=` puts the token in nginx access logs.
- A ban on the spare number stops all checks until relinked. Ops: [[WhatsApp Service Ops]].
