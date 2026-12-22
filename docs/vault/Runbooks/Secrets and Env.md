# Secrets and Env

Names only — never write values in the vault. Amplify settings are split between **app level** and **branch level** (`main`). Only names matching the `amplify.yml` whitelist reach the server: `MENU_SOURCE|MENU_CACHE_TTL_MS|PETPOOJA_*|ORDERING_MODE|OWNER_PASSWORD|OWNER_SESSION_SECRET|ADMIN_EMAILS|RAZORPAY_*|PUBLIC_BASE_URL|DATA_DIR|DOCS_TABLE|DOCS_REGION|REVIEWS_AUTO_APPROVE|GOOGLE_CLIENT_ID|GOOGLE_CLIENT_SECRET|WA_CHECK_URL|WA_CHECK_TOKEN|SMS_*`. `NEXT_PUBLIC_*` are baked in at build.

| Name | Used by | On Amplify? |
|---|---|---|
| MENU_SOURCE, MENU_CACHE_TTL_MS, PETPOOJA_APP_KEY/APP_SECRET/ACCESS_TOKEN/REST_ID/DEFAULT_TABLE_NO | [[Menu and PetPooja]] | yes |
| PETPOOJA_ORDER_BASE_URL, PETPOOJA_PLATFORM_ID/NAME, PETPOOJA_CALLBACK_SECRET, PETPOOJA_MENU_ENDPOINT | [[Table Ordering]] | yes (MENU_ENDPOINT local only) |
| ORDERING_MODE | [[Table Ordering]] | yes (`mock`) |
| NEXT_PUBLIC_ENABLE_ORDERING | flag | yes |
| NEXT_PUBLIC_ENABLE_TABLE_NUMBERS | not used since 23 Dec 2026 (table number always shows); can be removed | yes |
| OWNER_PASSWORD, OWNER_SESSION_SECRET, ADMIN_EMAILS | [[Owner Dashboard]] | password yes; session secret not set; ADMIN_EMAILS **not set yet** (needed for Google admin sign-in) |
| RAZORPAY_KEY_ID/KEY_SECRET/WEBHOOK_SECRET (live, used only when ORDERING_MODE=live) | [[Payments and Razorpay]] | yes, app level (19 Dec) |
| RAZORPAY_TEST_KEY_ID/TEST_KEY_SECRET/TEST_WEBHOOK_SECRET (ordering off/mock) | [[Payments and Razorpay]] | yes, app level (19 Dec) |
| PUBLIC_BASE_URL | [[Google Sign-in]], links | yes |
| DOCS_TABLE, DOCS_REGION | [[DynamoDB Document Store]] | yes |
| GOOGLE_CLIENT_ID/SECRET | [[Google Sign-in]] | yes (app level) |
| WA_CHECK_URL, WA_CHECK_TOKEN | [[Phone Verification]] | yes (app level) |
| SMS_MODE, SMS_REGION, SMS_SENDER_ID, SMS_DLT_ENTITY_ID, SMS_DLT_TEMPLATE_ID | [[SMS and DLT]] | **no** (test mode) |
| BOT_MODEL, BOT_EFFORT, MEMORY_MODEL, BEDROCK_REGION | [[AI Waiter]] (optional, defaults in `lib/bedrock.ts`) | whitelisted; credentials come from the compute role, no key |
| LOYALTY_STAFF_PIN, LOYALTY_DEMO | [[Loyalty Card]] | **PIN not set yet**; PIN now whitelisted |
| REVIEWS_AUTO_APPROVE, DATA_DIR | dev | no |

EC2 secrets: `WA_CHECK_TOKEN` in `/home/ubuntu/shahzoor/wa.skyparkcafe.in/.env`, Baileys session in `./auth/`. SSH key file is on the owner's PC (`D:/Shahzoor/…pem`), never in the repo.

## AWS permissions (no keys)
The live app uses the Amplify compute role `skypark-dine-compute`, with inline policies:
- `docs-table`: dynamodb GetItem, PutItem, DeleteItem, Scan on `skypark-dine-docs` (Scan/DeleteItem added 2026-12-19; before that the admin overview, AI chats, "forget me" and second-phone sign-in failed live).
- `bedrock-kimi`: InvokeModel(+WithResponseStream) on Moonshot models and the `in.moonshotai.*` profiles.
- `sms`: sns:Publish, sns:GetSMSSandboxAccountStatus.
Local dev uses your own AWS profile, which hides missing role permissions — check `/owner/health` after deploying anything that touches AWS.

## Live table sync and table QR codes (added 21 Dec 2026)
| Var | What |
|---|---|
| `LIVE_EVENTS_HTTP` / `LIVE_EVENTS_REALTIME` | AppSync Events domains (ap-south-1, API `skypark-dine-live`) |
| `LIVE_EVENTS_API_KEY` | AppSync API key, **expires 2027-12-20**; renew before then. Sent to phones (it can only listen or nudge a table to re-read) |
| `TABLE_KEY_SECRET` | Makes each table's QR code (`k=`). Changing it breaks every printed QR |
| `TABLE_KEY_REQUIRED` | `1` = links without the right code can't order or see a table |
| `LIVE_EVENTS_KEY_EXPIRES` | Optional `YYYY-MM-DD`; drives the key-expiry gauge on /owner (default 2027-12-20 in `lib/live.ts`). Set it when the key is renewed |
See [[Live Table Sync over AppSync Events]]. These reach the server only because `amplify.yml`'s env grep lists `LIVE_EVENTS_` and `TABLE_KEY_` (added 22 Dec 2026).
