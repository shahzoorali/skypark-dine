# One Record per Guest

**Decision** (Dec 2026): store each guest as `guest/<id>` plus a `guest-sub/<googleSub>` index, replacing the single `guests.json` document.
**Why**: the single document would pass DynamoDB's 400 KB limit at roughly 100–200 guests and every page view rewrote all guests.
**Details**: whole-profile saves keep `loyalty`, `details`, `phoneCheck`, `waLookups`, `account` from the stored copy (only `update()` changes them); forgetting a guest also deletes their account index; sign-in claims the index atomically. Migration: [[Guest Storage Migration]]. Tested locally and on DynamoDB (11 checks).
