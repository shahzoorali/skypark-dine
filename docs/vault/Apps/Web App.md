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

## Mobile UI rules (audit 2026-12-20)
- Pull-to-refresh stays on (no `overscroll-behavior` on html/body); sheets and inner lists use `overscroll-behavior: contain`.
- Every input is 16px or larger, or iPhone zooms in on focus.
- Sticky stack: radio (54px, `--top-offset`), logo bar (53px), section chips at `top: calc(52px + var(--top-offset))` (1px under the logo bar). Change both if the logo bar's height changes. Scroll-spy band starts at 185px.
- Category pages: chips go below search (passed to `MenuSections` as `nav`); `CatNavScroll` brings the current chip into view.
- Touch areas at least 44px: Add/qty buttons and the radio button grow their hit area with an invisible `::after`; footer links and "via ravist" are padded.
- No scroll boxes inside the page (Shoutouts shows the latest 4). Branded `app/not-found.tsx`.
- Open from the audit (need the owner's call): pinned bars take ~38% of the menu screen; no food above the fold on home; placeholder/demo sections visible; other venues' events in "What's on"; repeated tile photos; page behind sheets not scroll-locked (check on a real iPhone).
