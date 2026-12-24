# Shoutouts

A live public wall on the home page. `lib/shoutouts.ts` (doc `shoutouts`), `/api/shoutouts`, `components/ShoutoutWall.tsx`, `lib/liveSocket.ts`. Built 25 Dec 2026; it replaced a demo with made-up messages.

- **Read**: anyone, last 24 hours, newest 6 on the page. **Post**: only from a table link; same checks as ordering (table code when required, [[Location Lock]] when on).
- **Name**: first name if signed in, else "Guest", always with a public table tag ("Table 7"; owner's choice, 25 Dec 2026).
- **Live**: a notice on the AppSync channel `/tables/shoutouts-wall-public`, then phones read again; also every 60 s (10 s without live settings). Phones listen only while the wall is near the screen.
- **Limits**: 140 characters, 5 per table in 10 minutes, no repeats, no links, emails, phone numbers or common swear words (English, Hindi, Telugu). The word list is small: spaced-out swearing gets through.
- **Staff**: `/owner/shoutouts` (staff and up; button on Live tables) hides or shows a message; managers can close the wall. Logged.
- Deleted after 7 days, or with "forget me".
