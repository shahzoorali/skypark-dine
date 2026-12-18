# Merchandise

All That (allthatshop.in) products. `lib/merch.ts`, `components/Merch.tsx` (`MerchRail`, `MerchGallery`), product page `app/merch/[slug]/page.tsx`.

- No API: reads `props.pageProps.products` from the shop homepage `__NEXT_DATA__`. Cached 1 h (retry 5 min); in-stock first; duplicates dropped.
- Item fields: title, price, brand, family (filter chips), description, images, gallery video, colours (with photos), sizes, stock.
- Homepage rail → `/merch/<slug>` in-app page: gallery with thumbnails and video, colour dots, price, sizes, description, **Buy from [All That logo] ↗** opening the shop product page in a new tab.
- Gotcha: if the catalogue has never loaded on that server (cold start + shop down), product pages 404.
