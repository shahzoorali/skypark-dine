# Decision: Live table sync over AppSync Events
Date: 2026-12-21
Status: accepted

## Context
Everyone who scans a table shares one tab ([[Table Ordering]]), but phones only re-read it when the sheet was open or a round was waiting. The owner did not want background polling. Amplify's server can't hold connections open (short-lived requests, several server copies), so server-sent events from the app are out.

## Decision
AWS AppSync Events (ap-south-1, API `skypark-dine-live`, id `5ppxb2lcfbhqxpgi5rwwn5jmte`, namespace `tables`). The server posts a content-free "changed" notice to the table's channel whenever `withSessions` changes that table; phones hold one WebSocket and re-read `/api/orders` on a notice. API-key auth for both publish and subscribe: a forged notice only causes an extra read. Channel names include the table's QR code (`/tables/11-<code>`), so only phones that scanned the real QR can listen.

## Consequences
- Cost: about $1 per million operations and $0.08 per million connection-minutes. Under $1 a month at cafe volume.
- **The API key expires 2027-12-20** (AppSync keys last at most a year). Make a new one (`aws appsync create-api-key`) and update `LIVE_EVENTS_API_KEY` on Amplify before then, or live sync stops (ordering still works).
- Without the `LIVE_EVENTS_*` settings, everything works except live updates.
- Test mode still checks every 6 s while a round waits, because its pretend kitchen only answers when the table is read.
