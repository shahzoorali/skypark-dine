# Admin Dashboard Plan

Status: **planned** (2026-12-19). Grows the current [[Owner Dashboard]] (`/owner`, one shared password) into a full admin at `/owner/*`.

## Sections
| Section | What | Builds on |
|---|---|---|
| Overview | Today's revenue, tables, orders, average bill, new and returning guests, chats and 👍/👎, a service health strip, 7-day trends | `lib/owner/stats.ts` |
| Live | Open tables with each order round, KOT status, bill and payment; close a table; retry a failed KOT | [[Table Ordering]] |
| Orders | History with date, status and table filters; order detail (items, KOT, Razorpay ref, refunds view-only) | `orders.json` → move to one record per order first |
| Guests | Registered users: search, filters (signed in, card, profile done, memory on); detail: profile, phone (masked), orders, loyalty, memory facts, chats; actions: forget guest, adjust loyalty with a reason | [[Guests and Storage]] |
| AI waiter | Chats (done), instructions (done), **model settings**: bot model, effort, memory model, test-prompt button showing reply, speed and token use | [[AI Waiter]] |
| Menu | **Sync from PetPooja**: fetch now, show diff (new, removed, price changes, sold out), publish; missing photos, descriptions and allergens | [[Menu and PetPooja]] |
| Health | Live checks with latency: DynamoDB, Bedrock (bot + memory model), PetPooja menu and order API, Razorpay keys, Google sign-in config, WhatsApp check service, SMS (SNS spend and region), last Amplify deploy | — |
| Loyalty and reviews | Existing review moderation, rewards redeemed, gifts waiting | [[Loyalty Card]] |
| Settings | Admin users, ordering mode (shown; live needs a deliberate confirm), retention | — |

## Key decisions
- **Login**: replace the shared password with Google sign-in and an allow-list of admin emails with roles (owner: everything; manager: no settings or forget; staff: live tables only). Guest data and chats need named access.
- **Audit log** (`admin-log/<date>`): who changed the model, synced the menu, forgot a guest, adjusted loyalty, viewed a guest.
- **Model settings** live in a DynamoDB doc `bot-settings` read on each request (cached ~30 s), overriding `BOT_MODEL`/`BOT_EFFORT`/`MEMORY_MODEL`. Only models from an allow-list; IAM role `skypark-dine-compute` currently allows Moonshot models only, so adding Claude on Bedrock etc. needs a policy change.
- **Menu sync**: the menu cache is per server instance, so "sync" saves a snapshot to DynamoDB (`menu-snapshot`) with a version; every instance serves the latest published snapshot, falling back to a live fetch.
- **Health checks** run when the page opens (each with a timeout, in parallel) and never show secret values. Optional later: a schedule that alerts the owner when a check fails.
- Phone numbers masked unless revealed (revealing is logged). No CSV export of guests in v1.

## Phases
1. ~~Google admin login, roles, audit log, nav shell, Overview~~ **done 2026-12-19**
2. ~~Health page~~ **done 2026-12-19**
3. ~~Guests list and detail~~ **done 2026-12-19**
4. ~~AI model settings with test button~~ **done 2026-12-19**
5. ~~Menu sync with diff and snapshot~~ **done 2026-12-19** (review-after, not publish-gate; backup copy when PetPooja is down)
6. ~~Orders history and detail, Live table actions~~ **done 2026-12-19** (closed tables archived to `order/<id>` after 12 h)
