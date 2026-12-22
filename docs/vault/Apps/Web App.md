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
- The dish search bar (`.search`, home and menu pages) is cream with an orange outline, 52px tall: guests missed the old dark one.
- Sticky stack: radio (54px, `--top-offset`), logo bar (53px), section chips at `top: calc(52px + var(--top-offset))` (1px under the logo bar). Change both if the logo bar's height changes. Scroll-spy band starts at 185px.
- Category pages: chips go below search (passed to `MenuSections` as `nav`); `CatNavScroll` brings the current chip into view.
- Touch areas at least 44px: Add/qty buttons and the radio button grow their hit area with an invisible `::after`; footer links and "via ravist" are padded.
- No scroll boxes inside the page (Shoutouts shows the latest 4). Branded `app/not-found.tsx`.
- Open from the audit (need the owner's call): pinned bars take ~38% of the menu screen; no food above the fold on home; placeholder/demo sections visible; other venues' events in "What's on"; repeated tile photos; page behind sheets not scroll-locked (check on a real iPhone).

## Navigation speed and feedback (21 Dec 2026)
- `loading.tsx` on `/`, `/menu`, `/menu/[category]`, `/dish/[slug]` (dish layout), `/merch/[slug]`, `/loyalty`, `/profile`: a shimmer skeleton (`components/PageSkeleton.tsx`). Dynamic routes need it so Next prefetches the skeleton and switches pages straight away. The root one also covers `/owner/*`.
- `components/NavProgress.tsx` (root layout): thin orange top bar from a tap on any in-app link or Back/Forward until the target page is showing. Listens in the capture phase because `<Link>` cancels the click.
- `next.config.ts` `experimental.staleTimes` `{ dynamic: 30, static: 300 }`: pages seen in the last 30 s (Back, the next section tap) show from the client cache. Stock and orders keep their own polls.
- Menu cache (`lib/petpooja/index.ts`): one entry per table (was a single slot that tables kept evicting) and one shared PetPooja call while a fetch is running.
- `components/Breadcrumbs.tsx` + `CrumbLink.tsx`: back arrow to the nearest page above, trail with the current page as an orange pill, and a spinner on whichever crumb is loading (`useLinkStatus`). Used on menu, sections, dishes, merch, loyalty and legal pages.
- Testing gotcha: links clicked by a script (`el.click()` from browser tools) can do a full reload; real taps don't. Measure with real clicks on `next build && next start`.

## Page transition: room turn (22 Dec 2026)
- Guest pages turn like the corner of a room (the owner picked "Room" from Codrops' PageTransitions demo; rewritten for browser view transitions, no library). `components/RoomTurn.tsx` + "Room turn" in `app/globals.css`, 0.6 s, radio bar stays still.
- An empty `<ViewTransition key={pathname}>` in the root layout makes React start a transition when the page changes; the CSS animates the picture of the whole screen (`root`).
- **`<html style={{ viewTransitionName: 'root' }}>` is required**: React otherwise drops `root` from its transitions (it only leaves an explicit inline name alone).
- Direction: `data-turn` on `<html>`, set on tap. Breadcrumb links and pages nearer home turn back, others forward, admin pages have none. It is removed when the turn ends, so the page filling in after its loading placeholder (a second transition) does not turn again.
- The browser's Back/Forward and swipe-back switch at once: React skips transitions there, and iPhones animate the swipe themselves. Phones set to reduce motion, and browsers without support, just switch.
- CSS gotcha: the build drops the timing from an `animation` shorthand with no animation name; use the longhands.
