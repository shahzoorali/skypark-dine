/**
 * Typical allergens per dish, inferred from the dish name, section and
 * description using common Indian restaurant recipes.
 *
 * Categories follow FSSAI (Labelling & Display) Regulations 2020, Schedule II:
 * cereals containing gluten, crustaceans, milk, eggs, fish, peanuts, tree
 * nuts, soybeans and sulphites. Sesame and mustard are added because they are
 * common in this kitchen's style of food and widely listed internationally.
 *
 * These are ESTIMATES, not the kitchen's recipe. They are shown to guests as
 * "typical" and unconfirmed. When the kitchen confirms a dish, its allergens
 * go in content/dishes.ts, which always wins and is shown as confirmed.
 */

import type { Allergen } from '@/content/dishes';
import { slugify } from '@/lib/photos';

type Rule = { test: RegExp; add: Allergen[] };

// Matched against "<section> | <name> | <description>", lower-cased.
const RULES: Rule[] = [
  // Breads, buns, pasta, batters and wrappers made with wheat flour.
  { test: /\b(bread|bun|burger|sandwich|pizza|pasta|penne|spaghetti|lasagna|mac n cheese|noodle|wrap|roll|parathas?|naan|roti|kulcha|croutons?|hot dog|cake|pie|brownie|oreo|biscoff|cookie)\b/, add: ['gluten'] },
  { test: /\b(65|manchuri(a|an)|majestic|lollipop|spring roll|apollo|crispy|fried chicken|popcorn|fingers|sticks?|poppers|crumb|chicken & chips|batter|fish & chips|fillet|golden fried|honey chilli potato|nuggets?|drumstick)\b/, add: ['gluten'] },
  // Indo-Chinese sauces: soy sauce (soy + wheat).
  { test: /^(chinese starters|veg rice|non veg rice|veg noodles|non veg noodles)\b/, add: ['soy', 'gluten'] },
  { test: /\b(chilli|chilly|schezwan|manchuri(a|an)|kung pao|hot garlic|honey chilli|soy|teriyaki|korean)\b/, add: ['soy', 'gluten'] },
  // Milk.
  { test: /\b(paneer|cottage cheese|cheese|cheesy|mozz?[ae]?r+ell?a|parmesan|feta|cheddar|butter|cream|creamy|creame|alfredo|pesto|lasagna|pizza|shakes?|nutella|latte|cappucc?ino|mocha|frappe|cold coffee|irish|makhani|masala|cheesecake|banoffee|cake|brownie|stroganoff|sour cream|tandoori|tikka|kebab|caesar|ceaser|garlic bread|parathas?|steak|sandwich|burger|raita|lassi|buttermilk|kulfi)\b/, add: ['dairy'] },
  // Eggs: egg itself, mayo-based sauces, and the egg wash common in Indian fry batters.
  { test: /\b(egg|mayo|cocktail sauce|caesar|ceaser|meat ?balls?|cake|brownie|65|manchuri(a|an)|lollipop|majestic|apollo|chilli chicken|chilli fish|golden fried|drumstick|crispy fried chicken|crispy chicken|fried chicken|popcorn|lasagna|sticks?|fingers|crumb|fillet|nuggets?|chicken & chips|mixed (fried rice|noodles))\b/, add: ['egg'] },
  // Fish (anchovy/Worcestershire in Caesar dressing).
  { test: /\b(fish|anchov|caesar|ceaser)\b/, add: ['fish'] },
  // Crustaceans. "Mixed" rice/noodles in Hyderabad usually include prawns.
  { test: /\b(prawns?|shrimps?|crab|lobster|seafood|mixed (fried rice|noodles))\b/, add: ['shellfish'] },
  { test: /\bpeanut|kung pao\b/, add: ['peanuts'] },
  // Tree nuts: cashew paste in North Indian gravies, nut spreads, pesto, pecans.
  { test: /\b(butter chicken|butter masala|makhani|korma|shahi|malai|nutella|hazelnut|pesto|cashew|almond|pistachio|walnut|german chocolate|brownie)\b/, add: ['nuts'] },
  // Sesame: seeded burger buns, sesame toppings on honey chilli dishes.
  { test: /\b(burger|honey chilli|sesame|korean)\b/, add: ['sesame'] },
  // Mustard: sauces, kasundi in Kolkata rolls, mustard oil in achari/tandoori marinades.
  { test: /\b(mustard|kolkata roll|achari|tandoori|tikka|kebab|hot dog|korean delight)\b/, add: ['mustard'] },
  { test: /\b(wine|vinegar pickle|dried fruit|raisin)\b/, add: ['sulphite'] },
];

/** Dish-level corrections where the rules guess wrong. Keyed by slug. */
const OVERRIDES: Record<string, { add?: Allergen[]; remove?: Allergen[] }> = {
  // Plain drinks: nothing.
  'cranberry-coffee': { remove: ['dairy'] },
  // Brownie Overload shake: brownie (gluten, egg, nuts) + milk + ice cream.
  'brownie-overload': { add: ['gluten', 'egg', 'dairy', 'nuts'] },
  'oreo-blast': { add: ['gluten', 'soy', 'dairy'] },
  'classic-nutella': { add: ['soy', 'dairy', 'nuts'] },
  'peanut-butter-thick-shake': { add: ['dairy', 'peanuts'] },
  // Banoffee: biscuit base, butter, cream, condensed milk.
  'banoffee-pie': { add: ['gluten', 'dairy'] },
  'biscoff-cheesecake': { add: ['gluten', 'dairy', 'egg', 'soy'] },
  'german-chocolate-cake': { add: ['gluten', 'dairy', 'egg', 'nuts'] },
  // Fried rice / noodles with egg in the name already match; plain veg ones get soy+gluten via the section rule.
  'honey-garlic-chicken': { add: ['dairy', 'soy', 'gluten'] },
  'crispy-chicken-with-honey-sauce': { add: ['soy', 'gluten', 'egg'] },
  'pepper-chicken': { add: ['soy', 'gluten'] },
  'lemon-basil-fish': { add: ['gluten'] },
  // Laccha paratha is layered with ghee.
  'laccha-paratha': { add: ['dairy'] },
  // Zeera rice: tempered in ghee.
  'zeera-rice': { add: ['dairy'] },
  'mixed-veg-pulao': { add: ['dairy', 'nuts'] },
  'chicken-pulao': { add: ['dairy', 'nuts'] },
  // Roast chicken: butter baste.
  'roast-chicken-full-bird': { add: ['dairy'] },
  'roast-chicken-half-bird': { add: ['dairy'] },
  'lamb-chops': { add: ['dairy', 'mustard'] },
  'grilled-fish': { add: ['dairy'] },
  // Caesar salads have croutons (gluten) — the rule already covers dressing.
  'veg-ceaser-salad': { add: ['gluten', 'dairy'], remove: ['fish'] },
  'chicken-ceaser-salad': { add: ['gluten', 'dairy'] },
  'shanghai-chicken-salad': { add: ['soy', 'sesame'] },
  'cajun-fried-chicken-salad': { add: ['gluten', 'mustard'] },
  'bbq-chicken-salad': { add: ['mustard'] },
  'the-healthy-delight': { add: ['mustard'] },
  'kolkata-roll-non-veg': { add: ['egg'] },
  // Sausages and salami: often contain soy and gluten fillers.
  'chicken-sausage-pizza': { add: ['soy'] },
  'chicken-salami-pizza-10-inches': { add: ['soy'] },
  'oh-boy': { add: ['soy', 'gluten', 'sesame'] },
  'chicken-hot-dog-sandwich': { add: ['soy'] },
  // Aloo/Chicken 65 combos come with parathas.
  // Description says "seafood" but it is fish only; plain fries are not coated.
  'fish-chips': { remove: ['shellfish'] },
  'french-fries': { remove: ['gluten'] },
  'peri-peri-fries': { remove: ['gluten'] },
  'beef-stroganoff': { add: ['gluten'] },
  'aloo-65-with-2-parathas': { add: ['gluten', 'dairy'] },
  'chicken-65-with-2-parathas': { add: ['gluten', 'dairy'] },
};

const ORDER: Allergen[] = ['gluten', 'shellfish', 'dairy', 'egg', 'fish', 'peanuts', 'nuts', 'soy', 'sulphite', 'sesame', 'mustard', 'celery'];

export function typicalAllergens(input: {
  name: string;
  section: string;
  description?: string;
  diet: 'veg' | 'nonveg' | 'egg' | 'unknown';
}): Allergen[] {
  const text = `${input.section} | ${input.name} | ${input.description ?? ''}`.toLowerCase();
  const found = new Set<Allergen>();
  for (const rule of RULES) if (rule.test.test(text)) rule.add.forEach(a => found.add(a));

  const override = OVERRIDES[slugify(input.name)];
  override?.add?.forEach(a => found.add(a));
  override?.remove?.forEach(a => found.delete(a));

  // In India a dish marked veg is eggless by definition (green dot): batters
  // and mayo are made without egg. Never guess egg into a veg dish, except
  // desserts/bakes where the override says so explicitly.
  if (input.diet === 'veg' && !override?.add?.includes('egg')) found.delete('egg');

  return ORDER.filter(a => found.has(a));
}

/** Guest-facing names, worded the way FSSAI lists them. */
export const ALLERGEN_LABEL: Record<Allergen, string> = {
  gluten: 'Wheat / gluten',
  shellfish: 'Crustaceans (prawns)',
  dairy: 'Milk',
  egg: 'Egg',
  fish: 'Fish',
  peanuts: 'Peanuts',
  nuts: 'Tree nuts',
  soy: 'Soy',
  sulphite: 'Sulphites',
  sesame: 'Sesame',
  mustard: 'Mustard',
  celery: 'Celery',
};

/**
 * Allergens for a dish: the kitchen's confirmed list from content/dishes.ts
 * when there is one, otherwise the typical estimate.
 */
export function dishAllergens(
  item: { name: string; description?: string; diet: 'veg' | 'nonveg' | 'egg' | 'unknown' },
  section: string,
  confirmed?: Allergen[],
): { list: Allergen[]; confirmed: boolean } {
  if (confirmed) return { list: confirmed, confirmed: true };
  return { list: typicalAllergens({ ...item, section }), confirmed: false };
}
