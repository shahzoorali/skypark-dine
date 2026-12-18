# PWA Plan

Status: **planned** (Dec 2026). Already in place: `app/manifest.ts` (standalone, theme `#2D2D2D`), icons 192/512/maskable, Apple touch icon, favicon ([[Branding and Icons]]). Missing: service worker, offline, install prompt, push.

Grounded in the Next.js 16 guides in `node_modules/next/dist/docs/01-app/02-guides/progressive-web-apps.md` and `offline-support.md`: hand-written `public/sw.js` or **Serwist** (has a Turbopack example; the old `next-pwa` is webpack-only), `web-push` with VAPID keys, and the experimental `useOffline` hook.

## Phase 1 — Installable, done properly (~1 day)
- Manifest: `id`, `scope: '/'`, `start_url: '/?source=pwa'`, `orientation: portrait`, `categories: ['food']`, screenshots (narrow), **shortcuts**: Menu, My loyalty card, Order at my table.
- `metadata.appleWebApp` (capable, black-translucent status bar, title) + iOS splash images.
- Install prompt UX (big, visual, one line): Android `beforeinstallprompt` → "Add Skypark to your home screen" button shown at good moments (after the loyalty card is created, after paying). iOS → a picture sheet: Share ⬆ → Add to Home Screen.
- Track installs (`appinstalled`, `?source=pwa`).

## Phase 2 — Service worker and offline (~2 days)
- `public/sw.js` registered from a small client component; headers for `/sw.js` (no-cache, `Service-Worker-Allowed`) and a CSP per the Next guide.
- Caching rules:
  - `/_next/static/*`, `/icons/*`, `/brand/*`, `/menu/*` photos → cache-first (immutable).
  - Menu pages and `/api/menu` → stale-while-revalidate, so the menu opens instantly and works offline.
  - Never cache: `/api/orders*`, `/api/payments*`, `/api/profile`, `/api/loyalty`, `/api/auth*`, `/api/guest`, `/owner*`, the radio stream, third-party media.
- Offline page: "You're offline — the menu still works; ordering and paying need a connection."
- `experimental.useOffline` + `useOffline()` for a small "Offline" banner and auto-retry of navigations.
- Versioned caches and a "New version — tap to refresh" toast on SW update.

## Phase 3 — Push notifications (~2–3 days)
- VAPID keys (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` → add to Amplify and the `amplify.yml` whitelist).
- Subscriptions stored on the guest record ([[Guests and Storage]]), only for signed-in guests who allow it.
- Uses: order accepted / food on its way, bill ready, loyalty gift unlocked, birthday and anniversary treats (needs a daily job, e.g. EventBridge → an API route), offers only with the profile offers consent ([[Profile Journey]]).
- iOS supports web push only when installed (16.4+) — ask after install.

## Phase 4 — App-like touches (optional)
- "Scan table QR" in the installed app (camera `BarcodeDetector`, fallback to typing the table number), because a home-screen launch has no `?table=`.
- Badging API for unread offers; share target for posting to shoutouts.

## Gotchas to plan for
- **iOS keeps separate cookies for Safari and the installed app** → guests must sign in again inside the app; make the account bar prominent on first launch.
- Google sign-in and Razorpay checkout must be tested in standalone mode (redirect-based flows; no popups).
- Don't let the SW cache personalised HTML (For you, loyalty) for another guest — keep those network-only or client-rendered.
- Keep the radio as a streaming exception (no SW interception).

## Testing
Chrome DevTools → Application (manifest, SW, offline), Lighthouse PWA/performance, real Android + iPhone installs, `next dev --experimental-https` for push locally.
