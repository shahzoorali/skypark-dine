# Menu and PetPooja

- **Source switch**: `MENU_SOURCE=mock|petpooja`. Mock (`lib/petpooja/mock.ts`) uses delivery prices — never serve it as real. Live is set on Amplify.
- **Code**: `lib/petpooja/` (client, normalize, types, mock, cache) → `lib/menu.ts` view model. `app/api/menu` and `app/api/stock` are the only routes that talk to PetPooja for menu.
- **Endpoint**: `onlineapipp.petpooja.com/thirdparty_fetch_dinein_menu`. Wire fields are **hyphenated** (`app-key`, `app-secret`, `access-token`). The Apiary/AWS host returns invalid credentials — don't switch.
- **IDs**: admin outlet 83305; API `restID` **m5odcjr4**; `f1d89o3ks2` is PetPooja's demo outlet (don't use).
- `tableNo` is required; `PETPOOJA_DEFAULT_TABLE_NO` is the fetch key.
- **Manual only (21 Dec 2026)**: see below. `MENU_CACHE_TTL_MS` and the menu-window cache key are gone.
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

## Manual menu updates (21 Dec 2026)
- The owner asked for no automatic fetching. PetPooja's menu is fetched **only** by **Fetch from PetPooja now** on `/owner/menu` (`getMenu({ force: true })`). That saves `menu-lastgood`, which is now the published menu.
- Everything else reads that saved copy: menu and dish pages, `/api/stock`, the AI waiter, orders (dish check and prices), the health check, Mark all as reviewed. Each server keeps it in memory for 30 s, so a fetch reaches all servers within 30 s.
- A change in PetPooja (price, new dish, dish switched off) reaches guests only after someone presses Fetch. Orders check dishes against the saved copy, so a dish switched off in PetPooja but not fetched yet can still be ordered, and the till cancels it ("Items out of stock").
- The once-a-minute sold-out check on menu pages (`useLiveStock`) was removed: stock only changes on a fetch.
- A fetch that returns no dishes is refused and the saved menu kept (a blank `PETPOOJA_DEFAULT_TABLE_NO` makes PetPooja return only its table list). Brand-new setup with nothing saved: the first page load fetches once.
- Bunking Hours was deleted from PetPooja (Dec 2026), so there is no time-window handling any more.
- Health check: warns when the saved menu is 7+ days old.
