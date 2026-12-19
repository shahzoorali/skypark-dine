# Table Ordering

Guest orders from the table; rounds go to the kitchen as KOTs; guest asks for the bill and pays ([[Payments and Razorpay]]).

- **Code**: `lib/orders/` (`index.ts` flow, `petpooja.ts` API calls, `store.ts`: open tables + tables closed <12 h in doc `orders.json`; finished tables in `order/<id>`, `types.ts`). UI in `components/Ordering.tsx`.
- **Routes**: `/api/orders` (GET view, POST round), `/api/orders/bill`, `/api/orders/close`, PetPooja callback `/api/petpooja/cb/[secret]/[event]` (secret = `PETPOOJA_CALLBACK_SECRET`).
- **ORDERING_MODE**: `off` (menu only) · `mock` (whole flow, KOTs auto-accepted, nothing reaches PetPooja) · `live` (real till). **Production is `mock`** — see [[Ordering Stays in Mock Mode]].
- **PetPooja DineIn (new flow)**: base `https://ordgendineincb.petpooja.com` (`save_order`, `request_bill`, `bill_settlement`), outlet m5odcjr4, platform 368084 "Sky Park DineIn API". **No sandbox**: live tests print in the real kitchen. Custom payment types unsupported. The callback path PetPooja actually calls is **unverified**.
- Table number comes from the QR URL (`?table=`); flags in `config/flags.ts` / `NEXT_PUBLIC_ENABLE_*`.
- Each round is also recorded on the guest's profile when they consented ([[Taste and Recommendations]]).
- Demo-only: clear table, simulated payment.

## Storage (since 2026-12-19, admin phase 6)
- `withSessions` / `openSessionFor` / `allSessions` still use the shared doc `orders.json` (unchanged flow, one safe read-modify-write).
- `archiveClosed()` moves tables **closed over 12 h ago** to `order/<id>` (record written first, then removed from the shared doc — never lost; at most every 10 min per server). The 12 h lets late till callbacks and Razorpay webhooks still find the table. Runs from the admin Overview and Orders pages (Amplify runs nothing after a response). No manual migration: old closed tables move on the first run.
- `everySession()` = shared doc + `order/` (a Scan; admin and stats only). `sessionById()` checks both. The live tables page uses only the shared doc (polled every 30 s).
- New tables record `mode` (`mock`/`live`); older ones are detected as test by `MOCK…` KOT ids, `MOCK-` invoices or `SIM…` payments (`lib/owner/orders.ts` `isTest`).

## Admin orders (`/owner/orders`, manager)
- List: one row per table visit; ranges today / 7 days (default) / 30 days / all; status open / paid / closed / with issues; hide test orders; search by table ("42", "T42", "table 42" = that table only) or by order ID, invoice, KOT or Razorpay ID. KPIs count real (non-test) money only.
- Issues: rejected/failed rounds, PetPooja settlement failed. Closed with money still owed is **not** an issue (counter payment) — shown as a note on the order.
- Detail `/owner/orders/<id>`: timeline, rounds with notes and KOT ids, bill with taxes and charges, payments with Razorpay dashboard links and a link to the paying guest. Opening it is logged ("viewed order"). Refunds stay in the Razorpay dashboard.
- Live tables: managers get a "Details →" link per table.
- Audit fixes (19 Dec): `archiveClosed` removes a table from the shared doc only if it is unchanged since it was copied (a late update waits for the next run); `sessionById` checks the archived record's id (archive keys strip odd characters); "Forget guest" (`guestStore.remove`) also unlinks their guest id from table payments (`forgetGuestInOrders`), so orders keep the money but not the person.
