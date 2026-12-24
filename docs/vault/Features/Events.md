# Events

"What's on" rail (`EventsRail` in `components/Community.tsx`), data `lib/events.ts`.

- **Source**: Hyderabad events borrowed from `ravist.in/hyd`. No API — parses the `"events":[…]` array from the page's React Server Components payload. On any failure (including one malformed media URL) the list is empty and the section is hidden.
- Cached per server 1 h (retry 5 min); a failed refresh keeps the last good list. Max 8 events, cancelled ones dropped.
- Each card links to its own page `https://ravist.in/hyd/event/<id>` (24-hex id check).
- Video posters: MP4 `posterUrl`/`featuredImageUrl` play as silent loops via `InViewVideo` — nothing downloads until 60% on screen, pauses off screen, still image with reduced motion.
