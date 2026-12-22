# Location Lock

When on, a phone can send an order only after showing it is at the cafe. Owners switch it on **/owner/mode** (starts **off**). See [[Ordering Only at the Cafe]].

- **Code**: `lib/geoLock.ts`; `/api/here` (guest check), `/api/owner/geo-lock` (owner, logged); `PlaceCheck` in `components/Ordering.tsx`; `components/admin/Ordering.tsx`.
- **Setting**: doc `geo-lock` (on, lat, lng, radius, own random secret). Cached 15 s. Default centre 17.407910, 78.442506, 500 m. No env vars.
- **Flow**: `POST /api/orders` answers 403 `code: LOCATION`; the sheet asks for location or the staff code; `/api/here` sets the signed httpOnly cookie `sp_here` for 3 h; the order is sent again.
- **Distance**: up to 300 m of the phone's stated error is forgiven. Error over 1 km (iPhone with Precise Location off) = "couldn't find you exactly".
- **Staff code**: 4 digits, new at 5 am IST, shown on /owner/mode and /owner/live. Wrong tries: 15 an hour per IP, 40 an hour in all (doc `geo-tries`).
- **Not locked**: browsing, asking for the bill, paying. So someone away from the cafe with a table link can still ask for that table's bill; required table codes ([[Table Ordering]]) limit that.
- The guest's location is never stored or logged ([[Privacy Page]]).
- If the setting can't be read, a fresh server treats it as off so orders don't stop.

## Gotchas
- Some in-app browsers never answer a location request, so the "Checking" step always offers the staff code; a late answer is ignored.
- Servers cache the setting for 15 s: `/api/here` reads it fresh, and `/api/orders` reads again before refusing.
- The admin switch ignores unsaved typing, so a half-typed location can't stop the lock being turned off.
