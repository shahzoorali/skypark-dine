# Menu and PetPooja

- **Source switch**: `MENU_SOURCE=mock|petpooja`. Mock (`lib/petpooja/mock.ts`) uses delivery prices — never serve it as real. Live is set on Amplify.
- **Code**: `lib/petpooja/` (client, normalize, types, mock, cache) → `lib/menu.ts` view model. `app/api/menu` and `app/api/stock` are the only routes that talk to PetPooja for menu.
- **Endpoint**: `onlineapipp.petpooja.com/thirdparty_fetch_dinein_menu`. Wire fields are **hyphenated** (`app-key`, `app-secret`, `access-token`). The Apiary/AWS host returns invalid credentials — don't switch.
- **IDs**: admin outlet 83305; API `restID` **m5odcjr4**; `f1d89o3ks2` is PetPooja's demo outlet (don't use).
- `tableNo` is required; `PETPOOJA_DEFAULT_TABLE_NO` is the fetch key.
- **Cache**: TTL `MENU_CACHE_TTL_MS`, key includes the IST menu window (scheduled categories, e.g. weekday 12:00–18:00).
- **Stock**: PetPooja's `instock` field is ignored — every returned item counts as available (commit 6871200). Sold-out comes from `/api/stock`.
- Photos: `public/menu/<slug>.jpg` + `manifest.json` (`npm run photos`); category pictures in `public/icons/food/*.webp` are **Swiggy placeholders for the POC** — replace before launch ([[Branding and Icons]]).
- Dish copy, allergens, ingredients: `content/dishes.ts`, `content/ingredients.ts`, `lib/allergens.ts`.

Related: [[Table Ordering]], [[Dish Pages]].

## Backup copy and admin menu page (admin phase 5)
- **Backup**: `lib/menuSnapshot.ts`. After a successful PetPooja fetch, the full menu is saved to doc `menu-lastgood` (at most every 15 min per server, ~70–100 KB). If PetPooja fails, `getMenu()` serves that copy with `fromBackup: true` (cached 30 s, error logged) so menu pages, `/api/stock` and the waiter keep working. Forced fetches (`force: true`: health check, admin fetch) still throw. Caveat: the backup may be from the other menu window (bunking hours) and shows every saved dish as available; ordering still needs PetPooja.
- **`/owner/menu`** (manager): dishes/sections, fetched time, backup age, last reviewed; **Fetch from PetPooja now** (force, this server only — others refresh within a minute; 1 per 10 s; logged) and **Mark all as reviewed** (saves compact doc `menu-reviewed`; logged).
- **Changes since review** (`diffSnaps`): new dishes, gone from PetPooja (switched off/sold out/deleted), price changes, renamed (changes slug → page and photo name), moved section, veg/non-veg changed, description changed.
- **What's missing** (`lib/owner/menu.ts`): no photo at all, no Skypark photo, no description, no ingredients, allergens not kitchen-confirmed.
- Decision: no "publish" gate — PetPooja stays the source of truth and guests see changes within a minute; the admin page reviews changes after the fact.
- Audit fixes (19 Dec): the backup copy is also used when PetPooja's reply can't be read (normalising is inside the fallback). Dishes in **time-limited sections** (`categorytimings`, e.g. a weekday lunch menu) are flagged `timed` in the reviewed copy and not listed as new/gone when they come and go with the hour — only counted in a note.
