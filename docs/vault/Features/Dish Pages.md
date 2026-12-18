# Dish Pages

`/dish/[slug]` (`app/dish/[slug]/page.tsx`): photo gallery, diet and spice, allergens and typical ingredients, reviews ([[Owner Dashboard]] moderates), add to cart ([[Table Ordering]]), favourite, AR / 3D view (`components/ArView.tsx`, models in `public/models`, `lib/models.ts`), related dishes, [[AI Waiter]].

- Reviews: `lib/reviews/` on the document store (`reviews.json`). Pending until approved unless `REVIEWS_AUTO_APPROVE=true`. The header comment in `lib/reviews/index.ts` still says JSON-file-only — **outdated**; it uses [[DynamoDB Document Store]] on Amplify.
