# Finished tables move to their own records

**Date:** 2026-12-19 · **Status:** accepted

**Context:** All table sessions lived in one document, `orders.json`. Every order and payment rewrites it, and DynamoDB items max out at 400 KB, so it would eventually fail.

**Decision:** Keep open tables (and tables closed under 12 h ago) in `orders.json`; move finished ones to `order/<id>` with `archiveClosed()`.

**Why:** The ordering flow (rounds, bill, split payments, till callbacks) needs one safe read-modify-write over the open tables, and rewriting it was the riskiest part. Archiving only finished tables keeps that code unchanged and the shared document small. The 12 h delay covers late till messages and payment webhooks, which look tables up only in the shared document.

**Consequences:** Order history needs a Scan (`everySession`) — admin and stats only. Archiving runs when admins open the Overview or Orders page. See [[Table Ordering]], [[DynamoDB Document Store]].
