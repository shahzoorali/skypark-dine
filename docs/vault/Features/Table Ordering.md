# Table Ordering

Guest orders from the table; rounds go to the kitchen as KOTs; guest asks for the bill and pays ([[Payments and Razorpay]]).

- **Code**: `lib/orders/` (`index.ts` flow, `petpooja.ts` API calls, `store.ts` sessions in doc `orders.json`, `types.ts`). UI in `components/Ordering.tsx`.
- **Routes**: `/api/orders` (GET view, POST round), `/api/orders/bill`, `/api/orders/close`, PetPooja callback `/api/petpooja/cb/[secret]/[event]` (secret = `PETPOOJA_CALLBACK_SECRET`).
- **ORDERING_MODE**: `off` (menu only) · `mock` (whole flow, KOTs auto-accepted, nothing reaches PetPooja) · `live` (real till). **Production is `mock`** — see [[Ordering Stays in Mock Mode]].
- **PetPooja DineIn (new flow)**: base `https://ordgendineincb.petpooja.com` (`save_order`, `request_bill`, `bill_settlement`), outlet m5odcjr4, platform 368084 "Sky Park DineIn API". **No sandbox**: live tests print in the real kitchen. Custom payment types unsupported. The callback path PetPooja actually calls is **unverified**.
- Table number comes from the QR URL (`?table=`); flags in `config/flags.ts` / `NEXT_PUBLIC_ENABLE_*`.
- Each round is also recorded on the guest's profile when they consented ([[Taste and Recommendations]]).
- Demo-only: clear table, simulated payment.
