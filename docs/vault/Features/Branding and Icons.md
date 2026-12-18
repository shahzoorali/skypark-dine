# Branding and Icons

- Wordmark SVGs: `public/brand/skypark-wordmark.svg` (orange `#f6921f`) and `skypark-wordmark-white.svg`; `components/Wordmark.tsx` (`tone="orange"|"cream"`), header in `components/MenuHeader.tsx`.
- App icons from the SP mark: `app/favicon.ico` (48 px), `app/icon.png` (256), `app/apple-icon.png` (180), `public/icons/app-192.png`, `app-512.png`, `app-maskable-512.png`; manifest `app/manifest.ts` (name "Skypark Cafe", standalone, theme/background `#2D2D2D`).
- Brand tokens `app/tokens.css` (copied from the design system — re-copy, don't edit).
- Partner logos: `public/brand/ravist.svg`, `allthat.svg`.
- **Placeholder**: category photos `public/icons/food/*.webp` were cut from Swiggy for the POC — copyright risk, replace with owned photos before launch (`components/CategoryIcons.tsx` `PHOTOS` map).
