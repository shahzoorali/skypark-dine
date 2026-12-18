# DynamoDB Document Store

**Decision** (commit 885bf5a): keep orders, guests and reviews as JSON documents in one DynamoDB table `skypark-dine-docs` (key `pk`, attributes `body`, `v`, `updatedAt`), through `lib/docStore.ts` (`readDoc`, `updateDoc`, `deleteDoc`, `listDocs`). Locally the same API uses files in `./data`.
**Why**: Amplify's filesystem is per instance and wiped; a full database was overkill for a POC.
**How it stays safe**: `updateDoc` is read-modify-write with a version check (`v`), retried up to 6 times, queued per document per instance. A missing document with a `null` fallback is never created by an update.
**Limits**: 400 KB per item; every update rewrites the whole document. Guests were split out because of this — [[One Record per Guest]]. `orders.json` and `reviews.json` are still single documents (watch their size).
