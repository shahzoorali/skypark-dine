# Owner Dashboard

`/owner` (login `/owner/login`). One shared password `OWNER_PASSWORD` → signed httpOnly cookie for 12 h (`lib/owner/auth.ts`; changing the password signs everyone out).

Shows live tables, sales, sold-out items, guest stats, review moderation and a link to AI waiter chats ([[AI Waiter]]) (`lib/owner/stats.ts`, routes `/api/owner/*`). Guest stats call `guestStore.all()`, a DynamoDB scan — fine at café scale ([[Guests and Storage]]).
