# Taste and Recommendations

In `lib/guests.ts`; surfaced by `/api/guest` and the "For you" area in `components/Guest.tsx`.

- `recordOrder` keeps up to 50 rounds; `lastVisit` merges rounds within 4 h. "Last time you had" + **Order again** after 3 h (skips sold-out and disliked dishes; `addLinesToCart`).
- Ratings 👍/👎 per dish (`like`, `dislike`, `unrate`); `toRate` lists today's unrated dishes after the bill.
- `scores()`: orders 4 per plate (max 3 plates) fading with a 45-day half-life; views 1, AI-waiter mentions 2, favourites 3; like +6; dislike = -100 (never suggested).
- `recommend()` → usual / try-new ranked by spice and spend fit; `describeForWaiter()` feeds the [[AI Waiter]].
- Profile diet and allergies from the [[Profile Journey]] are stored but **not yet used** in recommendations or the waiter.
