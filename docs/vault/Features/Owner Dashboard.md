# Owner Dashboard

Admin area at `/owner/*`. Plan for the rest: [[Admin Dashboard Plan]] (phase 1 done 2026-12-19).

## Sign-in and roles
- **Google** (`/api/owner/google` → the same Google callback as guests, flagged `admin` in the state cookie; guest profiles untouched). Only emails on the admin list get in; others see "not on the admin list".
- Admin list: DynamoDB doc `admins` (`lib/owner/admins.ts`), managed at `/owner/admins` by owners. Emails in env `ADMIN_EMAILS` (comma-separated, whitelisted in `amplify.yml`) are always owners and can't be removed in the app.
- Roles: **owner** (everything), **manager** (overview, chats, reviews; no admins/log), **staff** (live tables only). Checked on every request (list cached 30 s per server), so removal takes effect within 30 s. Last sign-ins are kept in the doc's `seen` map (so ADMIN_EMAILS owners get one too).
- Fallback: shared `OWNER_PASSWORD` signs in as owner "password" (under "Use the shared password instead"). Remove it once Google admin works.
- Session cookie `sp_owner` = `<expires>.<email b64url>.<hmac>`, 12 h, sameSite lax (set during the Google redirect). Key from `OWNER_SESSION_SECRET`, else OWNER_PASSWORD + GOOGLE_CLIENT_SECRET (changing either signs everyone out). With no secret at all, no session is valid. The admin log keeps the newest 1,000 entries per day.

## Pages
- `/owner` Overview (manager): today's KPIs, live tables summary, AI waiter 7-day stats, week chart, top dishes, sold out, guests, reviews.
- `/owner/live` (staff): open tables with rounds and Close (`components/OwnerLive.tsx`).
- `/owner/chats` (manager): see [[AI Waiter]].
- `/owner/ai` (manager to view and test, owner to save): AI settings — waiter and memory models, thinking level, switch the waiter off, test button. See [[AI Waiter]].
- `/owner/menu` (manager): PetPooja fetch, changes since last review, backup copy, dish page gaps. See [[Menu and PetPooja]].
- `/owner/orders` (manager): order history, filters, search, detail. See [[Table Ordering]].
- `/owner/admins`, `/owner/log` (owner).
- Shared top bar `components/OwnerNav.tsx`.

## Admin log
`lib/owner/log.ts`: doc per IST day `admin-log/YYYY-MM-DD`; logs sign-ins (and refusals), sign-outs, admin changes, closed tables, review decisions, waiter instructions, chat reviews. `/owner/log` shows 14 days.

Stats: `lib/owner/stats.ts` (guest stats scan all guests — fine at café scale, [[Guests and Storage]]).

## Health (`/owner/health`, manager)
`lib/owner/health.ts`, API `GET /api/owner/health` (`?fresh=1` runs now; at most once per 20 s per server, since it calls Bedrock). Checks in parallel, 12 s timeout each, no secret values ever shown:
database write+read (`health-ping`), Kimi K3 and K2.5 tiny prompts, PetPooja menu (forced fetch, dish count), ordering mode + last till callback, Razorpay keys (test/live, webhook last seen), Google config + `ADMIN_EMAILS`, WhatsApp service `/health` (linked?), SMS (mode, SNS sandbox, DLT).
- "Last heard from": `markSeen()` in the PetPooja callback and Razorpay webhook → doc `health-seen`.
- Settings list shows which env names are set (never values). Build info from `BUILD_JOB_ID/COMMIT/BRANCH/AT`, written by `amplify.yml`.
- The overview shows a one-line strip from the last report (≤10 min old, doc `health-last`).

## Guests (`/owner/guests`, manager)
`lib/owner/guests.ts`, API `POST /api/owner/guests`, UI `components/OwnerGuests.tsx`.
- List: counts, filters (signed in, card, profile done, memory on), search by name/email/id, or a **full** phone number (≥10 digits — no partial phone search). Newest first, 200 shown. No export.
- Detail `/owner/guests/<id>`: profile (phone masked; **Show** reveals and logs), loyalty with history, orders, taste, AI memory and their chats. Opening a guest or a chat is logged ("viewed guest"/"viewed chat", `logView`: once per admin per item per 10 min per server, so refreshes don't spam the log). Guest and chat links use `prefetch={false}`.
- Loyalty adjust (manager+, reason required, logged, note stored on the card history as `who: why`): add spend (may unlock gifts), remove spend (only up to the current card's spend; unlocked gifts aren't taken back), give/remove a reward. History type `adjust` added.
- Forget (owner only, type FORGET): `guestStore.remove` → profile, Google link and chats.

- **Ordering mode** page (/owner/mode, owner switches, manager views): see [[Table Ordering]].

- AppSync key gauge under the health strip (`components/OwnerKeyGauge.tsx`): days left on `LIVE_EVENTS_API_KEY`, green, amber under 60 days, red under 30 with renew steps. Date from `LIVE_EVENTS_KEY_EXPIRES` or the default in `lib/live.ts`.
