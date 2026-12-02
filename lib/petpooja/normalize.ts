import type { Menu, MenuCategory, MenuItem, Diet } from '@/lib/menu';
import type { PetpoojaMenuResponse, PetpoojaItem } from './types';

/**
 * PetPooja names carry internal kitchen/area tags such as "[De]" or "[sc]"
 * (e.g. "Fish Tikka [De]"). Guests should never see them.
 */
export function cleanName(name: string): string {
  return name
    .replace(/\s*\[[^\]]*\]\s*/g, ' ')
    .replace(/\s*\[[^\]]*$/, '') // a tag left unclosed at the end, e.g. "Burger ["
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** PetPooja attribute ids: 1 = veg, 2 = non-veg, 24 = egg (per their catalog docs). */
function toDiet(attributeId?: string): Diet {
  switch (attributeId) {
    case '1': return 'veg';
    case '2': return 'nonveg';
    case '24': return 'egg';
    default: return 'unknown';
  }
}

function num(value: string | undefined, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeItem(raw: PetpoojaItem): MenuItem {
  const variations = (raw.variation ?? []).filter(v => v.active !== '0');
  const variationPrices = variations
    .map(v => num(v.price, NaN))
    .filter(Number.isFinite);

  const basePrice = num(raw.price);
  const hasVariations = raw.itemallowvariation === 1 && variationPrices.length > 0;
  const price = hasVariations ? Math.min(...variationPrices) : basePrice;

  return {
    id: raw.itemid,
    name: tidyName(raw.itemname),
    description: DESC_OVERRIDES[tidyName(raw.itemname)] ?? tidyDescription(raw.itemdescription),
    price,
    fromPrice: hasVariations && variationPrices.length > 1,
    diet: toDiet(raw.item_attributeid),
    imageUrl: raw.item_image_url || undefined,
    categoryId: raw.item_categoryid,
    // Real payload (2026-09-26) uses "instock", not the "in_stock" the docs
    // showed, and only ever sends "1" or "2" — never "0". PetPooja has not
    // confirmed which value means out-of-stock; inferred from distribution
    // (240/256 items were "2", 16 were "1" — "2" read as the default
    // in-stock state, "1" as the minority 86'd items). Revisit if PetPooja
    // confirms otherwise.
    inStock: raw.instock !== '1' && raw.instock !== '0',
    rank: num(raw.itemrank, 9999),
    tags: raw.item_tags ?? [],
  };
}

export function normalizeMenu(
  response: PetpoojaMenuResponse,
  source: Menu['source'],
): Menu {
  const itemsByCategory = new Map<string, MenuItem[]>();

  for (const raw of response.items ?? []) {
    if (raw.active === '0') continue;
    const item = normalizeItem(raw);
    const bucket = itemsByCategory.get(item.categoryId);
    if (bucket) bucket.push(item);
    else itemsByCategory.set(item.categoryId, [item]);
  }

  const categories: MenuCategory[] = (response.categories ?? [])
    .filter(c => c.active !== '0')
    .map(c => ({
      id: c.categoryid,
      name: tidyName(c.categoryname),
      rank: num(c.categoryrank, 9999),
      timings: c.categorytimings || undefined,
      items: (itemsByCategory.get(c.categoryid) ?? []).sort(
        (a, b) => a.rank - b.rank || a.name.localeCompare(b.name),
      ),
    }))
    // An empty category is noise on a phone screen.
    .filter(c => c.items.length > 0)
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));

  const details = response.restaurants?.[0]?.details as
    | Record<string, string>
    | undefined;

  return {
    restaurantName: details?.restaurantname?.trim() || 'SKYPARK CAFE',
    categories: dropRepeats(categories),
    fetchedAt: new Date().toISOString(),
    source,
  };
}

/**
 * Spelling, capitalisation and punctuation fixes for names as typed into
 * PetPooja. Applied on display so guests see clean names even before the
 * POS is corrected. Keep the owner's list in step with these.
 */
const NAME_FIXES: [RegExp, string][] = [
  [/\bMozz?ar+ell?a\b|\bMozzrella\b/gi, 'Mozzarella'],
  [/\bCeaser\b/gi, 'Caesar'],
  [/\bArr?abb?iata\b/gi, 'Arrabbiata'],
  [/\bCloeslaw\b/gi, 'Coleslaw'],
  [/\bJalepeno\b/gi, 'Jalapeno'],
  [/\bCappuccion\b/gi, 'Cappuccino'],
  [/\bChilly\b/gi, 'Chilli'],
  [/\bManchuria\b/gi, 'Manchurian'],
  [/\bZeera\b/gi, 'Jeera'],
  [/\bThumbs Up\b/gi, 'Thums Up'],
  [/\bredbull\b/gi, 'Red Bull'],
  [/\bBlue Angle\b/gi, 'Blue Angel'],
  [/\bDevils\b/g, "Devil's"],
  [/\bBbq\b/gi, 'BBQ'],
  [/\bOg\b/g, 'OG'],
  [/\bMaincourse\b/gi, 'Main Course'],
  [/\bNon\s*-\s*Veg\b/gi, 'Non-Veg'],
  [/\bNon Veg\b/gi, 'Non-Veg'],
  [/\bAglio E Olio\b/gi, 'Aglio e Olio'],
  [/\bMac N Cheese\b/gi, 'Mac n Cheese'],
  [/\bwith\b/gi, 'with'],
  [/(\d+)\s*ml\b/gi, '$1 ml'],
  [/\(\s+/g, '('],
  [/\s+\)/g, ')'],
  [/\s+n$/, ''],            // stray "n" left at the end ("Crispy Fried Baby Corn n")
  [/[.,\s]+$/, ''],          // trailing full stops
];

const KEEP_UPPER = new Set(['BBQ', 'OG', 'ml', 'n', 'e', 'with', "Devil's"]);

function titleCase(name: string): string {
  return name.replace(/[A-Za-z][A-Za-z']*/g, word =>
    KEEP_UPPER.has(word) || word === word.toUpperCase() ? word : word[0].toUpperCase() + word.slice(1),
  );
}

export function tidyName(name: string): string {
  let out = titleCase(cleanName(name));
  for (const [re, to] of NAME_FIXES) out = out.replace(re, to);
  return out.replace(/\s{2,}/g, ' ').trim();
}

const DESC_FIXES: [RegExp, string][] = [
  [/\bmoz+[ae]r+ell?a\b/gi, 'mozzarella'],
  [/\bonoins\b/gi, 'onions'],
  [/\bonion rigs\b/gi, 'onion rings'],
  [/\bcloeslaw\b/gi, 'coleslaw'],
  [/\bceasar\b/gi, 'Caesar'],
  [/\bbarbque\b/gi, 'barbecue'],
  [/\bpanner\b/gi, 'paneer'],
  [/\bcreame\b/gi, 'cream'],
  [/\bsautee?d?\b(?= veggies| vegetables| with)/gi, 'sautéed'],
  [/\bsauted\b/gi, 'sautéed'],
  [/\bsauteed\b/gi, 'sautéed'],
  [/\blimedressing\b/gi, 'lime dressing,'],
  [/\bice berg\b/gi, 'iceberg'],
  [/\bGrill chicken\b/gi, 'grilled chicken'],
  // UK spellings.
  [/\bflavor/gi, 'flavour'], [/\bcolor\b/gi, 'colour'], [/\bsavory\b/gi, 'savoury'],
  [/\bcaramelized\b/gi, 'caramelised'], [/\btantalizing\b/gi, 'tantalising'], [/\bappetizer\b/gi, 'appetiser'],
  [/\bbarbeque\b/gi, 'barbecue'], [/\bcilantro\b/gi, 'coriander'],
  [/\s+([,.:])/g, '$1'],           // no space before punctuation
  [/([,:])(?=\S)/g, '$1 '],         // one space after a comma or colon
  [/\s{2,}/g, ' '],
];

export function tidyDescription(text?: string): string | undefined {
  if (!text?.trim()) return undefined;
  let out = text.trim();
  for (const [re, to] of DESC_FIXES) out = out.replace(re, to);
  out = out.trim().replace(/^[a-z]/, ch => ch.toUpperCase());
  if (!/[.!?]$/.test(out)) out += '.';
  return out;
}
/** Descriptions rewritten because PetPooja's text does not match the dish. */
const DESC_OVERRIDES: Record<string, string> = {
  'Paneer Coleslaw Sandwich': 'Grilled paneer and creamy coleslaw with cucumber, tomato, lettuce, cheese & cocktail mayo.',
  'Crunchy Cottage Cheese Burger': 'Golden-fried cottage cheese patty with crisp lettuce, fresh tomatoes and sweet caramelised onions, topped with creamy cocktail sauce and a melted slice of cheddar. Simple, satisfying and delicious.',
  'The OG Veg Burger': 'Crispy fried mixed veg patty stacked with fresh iceberg, caramelised onions and tangy gherkins, brought together with our signature cocktail sauce and a layer of melted cheddar.',
  'Chicken Stroganoff': 'Chunks of chicken in a sour cream & sherry sauce, served with buttered rice, sautéed veggies, garlic bread & potato of the day.',
};

/** Items hidden from guests: retired on the menu but still in PetPooja. */
const HIDDEN = new Set(['Big Red Bull 355 ml']);

/**
 * Drops hidden items and repeats of the same dish (same words in any order,
 * e.g. "Veg Burnt Garlic Fried Rice" / "Burnt Garlic Veg Fried Rice"); the
 * first one in menu order is kept. Empty sections are dropped after.
 */
function dropRepeats(categories: MenuCategory[]): MenuCategory[] {
  const seen = new Set<string>();
  return categories
    .map(category => ({
      ...category,
      items: category.items.filter(item => {
        if (HIDDEN.has(item.name)) return false;
        const key = item.name.toLowerCase().split(/\s+/).sort().join(' ');
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }),
    }))
    .filter(category => category.items.length > 0);
}