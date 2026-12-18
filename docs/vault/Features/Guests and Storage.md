# Guests and Storage

A guest profile holds visits, favourites, interest scores, recently viewed, orders, ratings, loyalty card, Google account, profile details and phone-check state. Types in `lib/guests.ts` (`GuestProfile`, `ProfileDetails`, `PhoneCheck`, `LoyaltyCard`).

## Identity
- Cookie `sp_guest` (httpOnly random UUID) + consent cookie `sp_consent` (`yes`/`no`). Without consent no profile is kept.
- Signing in with Google ties the profile to the account so it follows the guest across phones ([[Google Sign-in]]).

## Storage (`guestStore` in `lib/guests.ts`)
- `guest/<id>` — one document per guest; `guest-sub/<googleSub>` → `{ id }` index. On DynamoDB `skypark-dine-docs` (locally `./data/guest/`). See [[One Record per Guest]].
- `get`, `save` (whole profile; never rolls back `loyalty`, `details`, `phoneCheck`, `waLookups`, `account`), `update(id, fn)` (atomic, versioned), `remove` (also drops the account index), `signIn`, `all()` (owner only — a table scan).
- `signIn`: account owner found → refresh account, merge the phone's anonymous profile into it, delete that profile. First sign-in → attach to the phone's anonymous profile (or create one) after claiming the index.
- Old single document `guests.json` remains as a backup after [[Guest Storage Migration]].

## Gotchas
- Never write a whole profile you read long ago for card/profile changes — use `update()`.
- `/api/guest` GET runs on every page load and re-saves the profile (visit count).
