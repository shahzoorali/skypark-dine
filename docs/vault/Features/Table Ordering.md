# Table Ordering

Guest orders from the table; rounds go to the kitchen as KOTs; guest asks for the bill and pays ([[Payments and Razorpay]]).

- **Code**: `lib/orders/` (`index.ts` flow, `petpooja.ts` API calls, `store.ts`: open tables + tables closed <12 h in doc `orders.json`; finished tables in `order/<id>`, `types.ts`). UI in `components/Ordering.tsx`.
- **Routes**: `/api/orders` (GET view, POST round), `/api/orders/bill`, `/api/orders/close`, PetPooja callback `/api/petpooja/cb/[secret]/[event]` (secret = `PETPOOJA_CALLBACK_SECRET`).
- **ORDERING_MODE**: `off` (menu only) · `mock` (whole flow, KOTs auto-accepted, nothing reaches PetPooja) · `live` (real till). **Production is `mock`** — see [[Ordering Stays in Mock Mode]].
- **PetPooja DineIn (new flow)**: base `https://ordgendineincb.petpooja.com` (`save_order`, `request_bill`, `bill_settlement`), outlet m5odcjr4, platform 368084 "Sky Park DineIn API". **No sandbox**: live tests print in the real kitchen. Custom payment types unsupported. The callback path PetPooja actually calls is **unverified**.
- Table number comes from the QR URL (`?table=`); it always shows in the menu header.
- Each round is also recorded on the guest's profile when they consented ([[Taste and Recommendations]]).
- Demo-only: clear table, simulated payment.

- Limits per server: 5 order tries a minute per table, 60 per IP address (guests on the cafe Wi-Fi share one), plus the per-table cap on rounds in 10 minutes.
- Orders can be limited to phones at the cafe: [[Location Lock]].

## Storage (since 2026-12-19, admin phase 6)
- `withSessions` / `openSessionFor` / `allSessions` still use the shared doc `orders.json` (unchanged flow, one safe read-modify-write).
- `archiveClosed()` moves tables **closed over 12 h ago** to `order/<id>` (record written first, then removed from the shared doc — never lost; at most every 10 min per server). The 12 h lets late till callbacks and Razorpay webhooks still find the table. Runs from the admin Overview and Orders pages (Amplify runs nothing after a response). No manual migration: old closed tables move on the first run.
- `everySession()` = shared doc + `order/` (a Scan; admin and stats only). `sessionById()` checks both. The live tables page uses only the shared doc (polled every 10 s).
- New tables record `mode` (`mock`/`live`); older ones are detected as test by `MOCK…` KOT ids, `MOCK-` invoices or `SIM…` payments (`lib/owner/orders.ts` `isTest`).

## Admin orders (`/owner/orders`, manager)
- List: one row per table visit; ranges today / 7 days (default) / 30 days / all; status open / paid / closed / with issues; hide test orders; search by table ("42", "T42", "table 42" = that table only) or by order ID, invoice, KOT or Razorpay ID. KPIs count real (non-test) money only.
- Issues: rejected/failed rounds, PetPooja settlement failed. Closed with money still owed is **not** an issue (counter payment) — shown as a note on the order.
- Detail `/owner/orders/<id>`: timeline, rounds with notes and KOT ids, bill with taxes and charges, payments with Razorpay dashboard links and a link to the paying guest. Opening it is logged ("viewed order"). Refunds stay in the Razorpay dashboard.
- Live tables: managers get a "Details →" link per table.
- Audit fixes (19 Dec): `archiveClosed` removes a table from the shared doc only if it is unchanged since it was copied (a late update waits for the next run); `sessionById` checks the archived record's id (archive keys strip odd characters); "Forget guest" (`guestStore.remove`) also unlinks their guest id from table payments (`forgetGuestInOrders`), so orders keep the money but not the person.

## Ordering mode switch (2026-12-19)
- Owners switch off / mock (shown as "Test") / live on **/owner/mode** (`app/owner/(admin)/mode/page.tsx`, `components/admin/Ordering.tsx`, `app/api/owner/mode/route.ts`). Managers see it read-only. Every switch is in the admin log.
- Stored in doc `ordering-mode` (`lib/orderingMode.ts`); if never switched there, `ORDERING_MODE` in Amplify decides. Cached 15 s per server, so all servers follow within ~15 s.
- `orderingMode()` is sync; entry points (`viewFor`, `placeOrder`, `askForBill`, `startPayment`, `simulatePayment`, `markPaid`, loyalty route, close route, stats, health, orders page) call `await loadOrderingMode()` first.
- Going live needs typed `LIVE` and `liveBlockers()` empty: live Razorpay key/secret/webhook secret, PETPOOJA_ORDER_BASE_URL / REST_ID / PLATFORM_ID.
- **A table keeps the mode it opened in** (`session.mode`) for rounds, bill, Razorpay key set and settlement; "off" stops everything at once. Till-created (POS) tables are always live.
- Gotcha: a fresh server uses the env value until its first `loadOrderingMode()`; any new code path that depends on the mode must load it first.

## PetPooja order rules (from PetPooja, 21 Dec 2026)
- `parent_order_id` (session id) and `unique_id` (KOT id) must be **numeric**. Letters (old `SP…` ids) made `save_order` reply success with `order_id: null` and nothing reached the till. Ids are now `ms timestamp × 1000 + 3 random digits` (`numericId()` in `lib/orders/index.ts`).
- `table_no` must be a table name from the menu fetch's `tables` list (blank `tableNo` returns areas and tables). Live names: `1`–`19`, `Jango`, `Inside 1`–`Inside 4`, `R1`–`R11`…
- Item `id` must be the menu fetch's item id.
- The callback URL gets order acceptance and every KOT action done on the POS afterwards.
- Callbacks: PetPooja's `petpooja_parent_order_id` can repeat across visits to one table, so it only matches a table still open (newest first); our own `parent_order_id` matches first. Before this, a 21 Dec bill for Table 11 landed on an earlier, finished Table 11 visit.
- Paid in the app still shows as **Cash** at the till: `bill_settlement` takes no payment type, so the POS uses its default mode. PetPooja confirmed (21 Dec 2026) that bill_settlement always records CASH; other payment modes are on their roadmap with no date. Until then, reconcile app payments against Razorpay, not the till's payment split.

## Where to look when an order goes wrong
- Order, KOT and bill state with PetPooja's reasons: DynamoDB `skypark-dine-docs` (ap-south-1), item `orders.json` (open tables) and `order/<id>` (finished).
- Server logs: CloudWatch `/aws/amplify/dwzhgpn5a6cs0` (Amplify app for app.skyparkcafe.in). PetPooja errors are mostly stored on the KOT, not printed.
- `/owner/log` lists admin actions only.

## Bill and payment UI (`components/Ordering.tsx`)
- Two taps to pay: **Pay bill** on the order bar (when the cart is empty), then **Pay ₹…** fixed at the bottom of the sheet. A 5-second Undo runs before the till is asked; closing the sheet also cancels. The bottom buttons swap in place, so `SheetFoot` ignores taps for 0.7 s after a change (double taps). See [[Pay Bill Has an Undo, Not a Question]]. Once billed, the rounds fold into "N items ordered". Test-mode payments go straight through on the Pay button.
- Razorpay opens under a modal `<dialog>` (top layer), so the sheet closes while checkout is open and reopens after (`hideForCheckout` ref keeps the cart state).
- "View full bill" shows our own itemised receipt (business details from `config/business.ts`, round-off worked out from the bill), with "Save or print" (print CSS prints only the receipt). PetPooja's plain PDF stays as a small "Till copy (PDF)" link.

## Live sync and table QR codes (21 Dec 2026)
- Everyone at a table sees the same rounds, bill and payment within about a second: see [[Live Table Sync over AppSync Events]]. Code: `lib/live.ts` (publish, channel per table), the hook in `withSessions` (`lib/orders/store.ts`), and the socket in `components/Ordering.tsx`. Carts stay per phone.
- The bar flashes what changed when another phone acts: "New round added · N items", "Kitchen accepted your order", "Bill requested", "Your bill is ready", "Bill paid".
- No background polling. Phones re-read once when they come back on screen, and after reconnecting.
- Table QR codes: `?table=11&k=<code>`, the code an HMAC of the table name with `TABLE_KEY_SECRET` (`lib/tableKey.ts`). The phone keeps it in localStorage and sends `k` on every order call (not on payment confirm, which Razorpay's signature already guards). Links for every PetPooja table: **/owner/tables** (owners).
- `TABLE_KEY_REQUIRED=0` for now: links without a code still order and listen on `/tables/<t>-open`. Set it to `1` on Amplify once the new QR codes are on every table; then codeless or wrong-code links can't order or see the table.
- Split billing is off (`SPLIT_BILLS = false` in `components/Ordering.tsx`): one Pay button for what's left. The server still accepts part payments.
- Env: `LIVE_EVENTS_HTTP`, `LIVE_EVENTS_REALTIME`, `LIVE_EVENTS_API_KEY`, `TABLE_KEY_SECRET`, `TABLE_KEY_REQUIRED` (set on the Amplify `main` branch).

## After paying: thank-you page, visit ends (22 Dec 2026)
- PetPooja sends `close` about 25 s after `bill_settlement`, so a phone re-reading the table then saw an empty table page. The thank-you screen therefore never depends on the table being open.
- `lib/visit.ts` (browser): remembers the visit this phone is part of (table + `openedAt`), keeps past orders, and marks the table as ended in this tab. `components/VisitGuard.tsx` (layout) opens `/thanks` and strips `?table=` if Back or reload returns to it.
- Phones send `v=<openedAt>` on `GET /api/orders`; `viewFor` answers with their paid bill even after the table closed (closed tables stay in the shared doc 12 h). Without a matching `v`, a paid table reads as **empty**, so the next guests never see the last bill.
- Every phone that was part of the visit goes to `/thanks`, not only the payer.
- **Settled at the counter**: a till `close` on a table that has a bill also opens `/thanks`, worded "settled at the counter" with the bill total. A close without a bill (cleared or cancelled table) does not. The close callback is not known to say *paid*, so a billed table that staff void and close would show it too.
- To order again the guest scans the QR: a fresh load of a table link clears the ended mark. QR codes are fixed, so a saved or retyped table link counts as a scan too.
- `/orders` "My past orders": last 3 bills (`KEEP` in `lib/visit.ts`; was 20 until 25 Dec 2026) (app or counter), in localStorage on that phone only; starts empty for visits before this change. Cleared there, or by "forget me". Linked from `/thanks` and the home page.

## Till-only tables (tested 22 Dec 2026)
- An item added on the POS to Table 15, with no app order on that table, did **not** reach the app: no callback arrived and `/api/orders?table=15` showed nothing. PetPooja seems to call back only for tables whose first order came from the app (Table 10 on 21 Dec got staff-added KOTs after an app order). PetPooja confirmed this is by design (see below). Callbacks are now logged; see [[Server Logs]].

## Live sync was never on in production (found 22 Dec 2026)
- `amplify.yml` copies only whitelisted env names into `.env.production`; `LIVE_EVENTS_` and `TABLE_KEY_` were missing, so the server had no AppSync settings or table-code secret. Phones got no `live` config and never heard about changes (a Table 15 bill reached the server but not the phone). Fixed by adding both prefixes. **Any new env var must be added to that grep too.**
- Bills now keep PetPooja's item list (`bill.items`). The bill card lists items on the bill that no app round has as "Also on your bill, added by staff", and the receipt uses the till's items. PetPooja's bill callback includes till-added items even when no KOT callback came for them.

## Waiting and coming back (23 Dec 2026)
- "Bill requested" polls every 8 s in live mode, and after 20 s offers "Check again" and the counter.
- The tab remembers its table (`skypark.table` in sessionStorage, 6 h, `lib/visit.ts`); `VisitGuard` puts `?table=` back on `/`, `/menu` and `/dish` after pages without it. Cleared when the bill is paid.
- Order and bill replies now use the phone's table code, so the order bar stays once `TABLE_KEY_REQUIRED=1`.

## PetPooja's answers (received 22 Dec 2026)
- **Payment types**: if we don't call `bill_settlement` after `request_bill`, the cashier settles the bill at the till with any payment type set up there. PetPooja can add a separate payment type for us on request. `bill_settlement` itself still always records CASH.
- **Callbacks**: KOT callbacks are sent only for orders started through the API, never for orders added on the POS.
- **Running order**: there is no API that shares KOT data, so a table opened on the till can't be shown in the app.
- **Bill callback**: `/bill` sends every item on the order, including items staff added by editing an app order's KOT. We asked about till-opened tables; the answer only covers orders started by the API, so assume no bill callback for till-only tables.
- **Open choice (owner)**: keep automatic settlement and have cashiers use a new "Cash at counter" type for real cash (till "Cash" then means app payments), or stop calling `bill_settlement` and have cashiers settle app-paid bills with an app payment type.
