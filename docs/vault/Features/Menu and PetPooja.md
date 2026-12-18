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
