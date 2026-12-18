# Local Dev

```
npm install
cp .env.example .env.local   # names only; get values from the owner
npm run dev                   # http://localhost:3000 (LAN: http://<pc-ip>:3000)
```
- No `DOCS_TABLE` locally → documents are files in `./data/` (gitignored; guests in `data/guest/`).
- Google sign-in isn't configured locally (start route returns 503). To test signed-in flows, write a profile file in `data/guest/<id>` with an `account` and set cookies `sp_guest=<id>; sp_consent=yes`.
- SMS is test mode locally (code shown on screen); WhatsApp check is off unless `WA_CHECK_URL`/`WA_CHECK_TOKEN` are set.
- Checks: `npx tsc --noEmit -p .`, `npx eslint <paths>`.
- After `npm install` changes AWS SDK packages, restart the dev server (stale Turbopack cache shows `@smithy/core/...` module-not-found errors).
- Store tests can run against DynamoDB with `DOCS_TABLE=skypark-dine-docs DOCS_REGION=ap-south-1 npx tsx <script>` — clean up test records.
