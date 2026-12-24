# Radio

Homepage banner playing **Ravist Radio** (house and techno, 24/7) from `stream.ravist.in`. `components/Radio.tsx`; now-playing song and album cover from `/api/radio/now` (ravist metadata API, cached a few seconds, https covers only). Song info is fetched only while playing. Crossfade, no layout shift.

When the radio is off, or a song has no cover (or its cover does not load), the Skypark cover shows: `public/radio/skypark-cover.svg`, with a JPEG copy for phone lock screens. Replace both together.
