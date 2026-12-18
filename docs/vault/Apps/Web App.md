# Web App

Next.js 16.3 (App Router, Turbopack), React 19, TypeScript, plain CSS (`app/globals.css`, brand tokens in `app/tokens.css`). Package name `skypark-dine`.

## Pages
| Route | What |
|---|---|
| `/` | Home: radio banner, account bar, search, category grid, For You, events, shorts, merch, shoutouts, services, loyalty teaser |
| `/menu`, `/menu/[category]` | Full menu / one section with pills — [[Menu and PetPooja]] |
| `/dish/[slug]` | [[Dish Pages]] |
| `/loyalty` | [[Loyalty Card]] |
| `/profile?next=` | [[Profile Journey]] |
| `/merch/[slug]` | [[Merchandise]] product page |
| `/privacy` | [[Privacy Page]] |
| `/owner`, `/owner/login` | [[Owner Dashboard]] |

## API routes (`app/api/`)
menu · stock · orders (+ bill, close) · payments (start, confirm, simulate, webhook) · petpooja/cb/[secret]/[event] · guest · profile · loyalty · auth/google (+ callback), auth/logout · waiter · reviews · radio/now · owner (login, logout, reviews, tables).

## Also
- `app/manifest.ts`, `app/icon.png`, `app/apple-icon.png`, `app/favicon.ico` — [[Branding and Icons]]
- `amplify.yml` — build spec, see [[Deploy]]
- Scripts: `npm run dev|build|lint`, `shotlist`, `photos`, `probe:petpooja`; `scripts/migrate-guests.mjs` ([[Guest Storage Migration]])
