# Server Logs

Amplify writes the app server's output to CloudWatch log group `/aws/amplify/dwzhgpn5a6cs0` (ap-south-1).

## In the admin
- **/owner/logs** (owners only, "Server logs" in the nav). Switch **Debug mode** on there; it turns itself off after 24 h (doc `debug-mode`, `lib/debug.ts`).
- While on: live tail every 5 s, filters (errors, debug detail, PetPooja, payments, AI waiter), text search, last 5 min – 3 h, newest 500 lines. Lambda START/END/REPORT lines are hidden.
- While on, `dlog()` also logs PetPooja requests and replies (`lib/orders/petpooja.ts`), PetPooja callback bodies, Razorpay order creation and webhooks. Secrets are hidden and phone numbers shortened (`redact()`).
- Always logged (debug or not): one line per PetPooja callback (`petpooja callback <event> table=… order=… ok|rejected`, or `refused: wrong secret`), and Razorpay webhooks with a bad signature.
- Code: `lib/owner/logs.ts` (CloudWatch read), `app/api/owner/logs`, `app/api/owner/debug`, `components/admin/Logs.tsx`.
- Permission: inline policy **`read-app-logs`** on role `skypark-dine-compute` (`logs:FilterLogEvents` on that log group only), added 22 Dec 2026.

## Outside the admin
```
aws logs tail /aws/amplify/dwzhgpn5a6cs0 --region ap-south-1 --follow --since 15m
```
Or CloudWatch → Log groups → that group → Start tailing.

## Gotchas
- Debug logs contain order and payment details. Turn debug off when done; it is meant for the development phase.
- Before 22 Dec 2026 callbacks were not logged at all, so older logs can't show whether PetPooja called.
