# Guest Storage Migration

Moves the old single `guests.json` document into `guest/<id>` records plus `guest-sub/<sub>` indexes ([[One Record per Guest]]). Script: `scripts/migrate-guests.mjs`. Safe to re-run: a guest is only rewritten when the old copy's `lastSeenAt` is newer; the old document is left in place.

```
# DynamoDB (production)
DOCS_TABLE=skypark-dine-docs DOCS_REGION=ap-south-1 node scripts/migrate-guests.mjs
# local ./data
node scripts/migrate-guests.mjs
```

Order for production:
1. Run it (copies everyone).
2. Push and wait for the Amplify deploy.
3. Run it again (picks up changes made by the old code during the deploy).
4. Later, once happy, delete the `guests.json` item.

Status: run locally only (Dec 2026); production run pending with the push of the fixes.
