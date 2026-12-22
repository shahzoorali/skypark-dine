# Owner Dashboard

Admin area at `/owner/*`. Plan for the rest: [[Admin Dashboard Plan]] (phase 1 done 2026-12-19).

## Sign-in and roles
- **Google** (`/api/owner/google` → the same Google callback as guests, flagged `admin` in the state cookie; guest profiles untouched). Only emails on the admin list get in; others see "not on the admin list".
- Admin list: DynamoDB doc `admins` (`lib/owner/admins.ts`), managed at `/owner/admins` by owners. Emails in env `ADMIN_EMAILS` (comma-separated, whitelisted in `amplify.yml`) are always owners and can't be removed in the app.
- Roles: **owner** (everything), **manager** (everything except team, QR codes, activity and server logs; settings view-only, but may edit the waiter's instructions), **staff** (live tables only). Checked on every request (list cached 30 s per server), so removal takes effect within 30 s. Last sign-ins are kept in the doc's `seen` map (so ADMIN_EMAILS owners get one too).
- Fallback: shared `OWNER_PASSWORD` signs in as owner "password" (under "Use the shared password instead"). Remove it once Google admin works.
- Session cookie `sp_owner` = `<expires>.<email b64url>.<hmac>`, 12 h, sameSite lax (set during the Google redirect). Key from `OWNER_SESSION_SECRET`, else OWNER_PASSWORD + GOOGLE_CLIENT_SECRET (changing either signs everyone out). With no secret at all, no session is valid. The admin log keeps the newest 1,000 entries per day.

## Layout (redesigned 2026-12-23, see [[Admin Has Its Own Design]])
- Signed-in pages live in the route group `app/owner/(admin)/`; its `layout.tsx` checks the sign-in and draws the frame (`components/admin/Shell.tsx`: sidebar on desktop, bottom tabs + More on phones, Ctrl+K search). `app/owner/login` is outside it.
- Styles: `app/owner/admin.css` only (`.a-*`, tokens `--a-*`, under `.adm`). Building blocks: `components/admin/ui.tsx` (Page, Card, Pill, Figures...) and `client.tsx` (`post`, `useDesk` toasts and confirms, `useAction`, `AutoRefresh`, `Switch`). Page buttons: `actions.tsx`, `Ai.tsx`, `Ordering.tsx`, `Team.tsx`, `Health.tsx`, `Logs.tsx`. Dates, money and status words: `lib/owner/format.ts`.
- `app/owner/loading.tsx` must stay: without it the guest skeleton (`app/loading.tsx`) flashes first.
- Gotcha: `globals.css` hides everything but the guest's receipt in print; `admin.css` turns `.adm` back on.

## Pages
- `/owner` Today (manager): "Needs you" list (bill requests, kitchen problems, order issues of 7 days, reviews, bad AI answers, live key), figures, 7-day chart, top dishes. Refreshes every 30 s.
- `/owner/live` (staff): open tables, urgent first, every 10 s. Quiet for 8 h = stale.
- `/owner/orders` (manager): see [[Table Ordering]]. `/owner/guests`: below.
- `/owner/reviews` (manager): to check, published, hidden; a published review can be hidden again.
- `/owner/chats`, `/owner/ai` (manager; owner to save settings): see [[AI Waiter]].
- `/owner/menu` (manager): see [[Menu and PetPooja]].
- `/owner/mode` Ordering (owner switches, manager views): mode and [[Location Lock]].
- `/owner/tables` (owner): printable QR code per table (`qrcode-generator`). Table names come from PetPooja.
- `/owner/health` (manager); `/owner/admins` Team, `/owner/log` Activity, `/owner/logs` (owner).

## Rules
- Figures (`lib/owner/stats.ts`) leave out test orders unless the mode is Test, and count rounds and payments on the day they happened, not the day the table opened.
- Clearing a table needs its number **and** visit id (`POST /api/owner/tables {table, id}`); 409 if that visit is already gone, so a slow screen can't clear the next guests.
- Wrong shared passwords: limited per address, plus 30 per 15 min per server in all, since the address can be faked. Google sign-in is never limited.
- Live tables and Today open without the menu.
- Pages that refresh themselves ask `GET /api/owner/ping` first (`AutoRefresh`). Gotcha: `router.refresh()` during a 5xx makes Next load the page afresh, which left the live board on a 502 page. `error.tsx` retries every 10 s.
- "Needs you" lists only payment problems for tables that have left (`money` in `lib/owner/orders.ts`); a rejected round matters only while the guests are there.

## Admin log
`lib/owner/log.ts`: doc per IST day `admin-log/YYYY-MM-DD`; logs sign-ins (and refusals), sign-outs, admin changes, closed tables, review decisions, waiter instructions, chat reviews. `/owner/log` shows 14 days.

Stats: `lib/owner/stats.ts` (guest stats scan all guests — fine at café scale, [[Guests and Storage]]).

## Health (`/owner/health`, manager)
`lib/owner/health.ts`, API `GET /api/owner/health` (`?fresh=1` runs now; at most once per 20 s per server, since it calls Bedrock). Checks in parallel, 12 s timeout each, no secret values ever shown:
database write+read (`health-ping`), Kimi K3 and K2.5 tiny prompts, PetPooja menu (forced fetch, dish count), ordering mode + last till callback, Razorpay keys (test/live, webhook last seen), Google config + `ADMIN_EMAILS`, WhatsApp service `/health` (linked?), SMS (mode, SNS sandbox, DLT).
- "Last heard from": `markSeen()` in the PetPooja callback and Razorpay webhook → doc `health-seen`.
- Settings list shows which env names are set (never values). Build info from `BUILD_JOB_ID/COMMIT/BRANCH/AT`, written by `amplify.yml`.
- Today shows a one-line result from the last report (≤10 min old, doc `health-last`).

## Guests (`/owner/guests`, manager)
`lib/owner/guests.ts`, API `POST /api/owner/guests`, UI `components/admin/actions.tsx`.
- List: counts, filters (signed in, card, profile done, memory on), search by name/email/id, or a **full** phone number (≥10 digits — no partial phone search). Newest first, 200 shown. No export.
- Detail `/owner/guests/<id>`: profile (phone masked; **Show** reveals and logs), loyalty with history, orders, taste, AI memory and their chats. Opening a guest or a chat is logged ("viewed guest"/"viewed chat", `logView`: once per admin per item per 10 min per server, so refreshes don't spam the log). Guest and chat links use `prefetch={false}`.
- Loyalty adjust (manager+, reason required, logged, note stored on the card history as `who: why`): add spend (may unlock gifts), remove spend (only up to the current card's spend; unlocked gifts aren't taken back), give/remove a reward. History type `adjust` added.
- Forget (owner only, type FORGET): `guestStore.remove` → profile, Google link and chats.

- AppSync key card on Health, and a line on Today at 60 days: days left on `LIVE_EVENTS_API_KEY`, green, amber under 60 days, red under 30 with renew steps. Date from `LIVE_EVENTS_KEY_EXPIRES` or the default in `lib/live.ts`.
