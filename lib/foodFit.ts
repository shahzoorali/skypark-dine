import { dishContent, type Allergen } from '@/content/dishes';
import { typicalIngredients } from '@/content/ingredients';
import { dishAllergens } from '@/lib/allergens';
import type { ProfileDetails } from '@/lib/guests';
import type { MenuItem } from '@/lib/menu';
import { slugify } from '@/lib/photos';

/**
 * Does a dish fit the diet and allergies in the guest's profile? Used before we
 * suggest anything. Most allergens are estimates (lib/allergens), so this only
 * keeps likely problems out of suggestions; it never means a dish is safe.
 */
const ALLERGY: Record<string, Allergen> = {
  Nuts: 'nuts', Peanuts: 'peanuts', Dairy: 'dairy', Gluten: 'gluten', Eggs: 'egg', Soy: 'soy', Shellfish: 'shellfish', Sesame: 'sesame',
};
const ROOTS = /\b(onions?|garlic|potato(es)?|aloo|ginger|carrots?|radish|beetroot)\b/i;

export function fits(item: MenuItem, section: string, d: ProfileDetails | undefined): boolean {
  if (!d?.diet && !d?.allergies?.length) return true;
  const slug = slugify(item.name);
  const content = dishContent[slug];
  const has = new Set(dishAllergens(item, section, content?.allergens).list);
  if (d.allergies?.some(a => has.has(ALLERGY[a]))) return false;
  switch (d.diet) {
    case 'Vegetarian': return item.diet === 'veg';
    case 'Eggetarian': return item.diet === 'veg' || item.diet === 'egg';
    case 'Vegan': return item.diet === 'veg' && !has.has('dairy') && !has.has('egg');
    case 'Jain': return item.diet === 'veg' && !ROOTS.test([item.name, item.description, ...(content?.ingredients ?? typicalIngredients[slug] ?? [])].join(' '));
    default: return true;
  }
}
