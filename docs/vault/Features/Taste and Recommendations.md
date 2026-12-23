# Taste and Recommendations

In `lib/guests.ts`; surfaced by `/api/guest` and the "For you" area in `components/Guest.tsx`.

- `recordOrder` keeps up to 50 rounds; `lastVisit` merges rounds within 4 h. "Last time you had" + **Order again** after 3 h (skips sold-out and disliked dishes; `addLinesToCart`).
- Ratings 👍/👎 per dish (`like`, `dislike`, `unrate`); `toRate` lists today's unrated dishes after the bill.
- `scores()`: orders 4 per plate (max 3 plates) fading with a 45-day half-life; views 1, AI-waiter mentions 2, favourites 3; like +6; dislike = -100 (never suggested).
- `recommend()` → usual / try-new ranked by spice and spend fit; `describeForWaiter()` feeds the [[AI Waiter]].
- "Your usual" and "Try something new" leave out dishes that don't fit the profile's diet or allergies (`fits` in `lib/foodFit.ts`; allergens are mostly estimates). Favourites and "last time" are the guest's own picks and are not filtered.
- Only real orders (`live: true`) count towards taste; test-mode orders don't.
