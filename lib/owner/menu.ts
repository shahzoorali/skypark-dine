import type { Menu } from '@/lib/menu';
import { slugify } from '@/lib/photos';
import { dishContent } from '@/content/dishes';
import { typicalIngredients } from '@/content/ingredients';
import manifest from '@/public/menu/manifest.json';

/** What each dish is still missing for its page. */
export function menuGaps(menu: Menu) {
  const photos = new Set<string>(manifest.slugs);
  const rows = menu.categories.flatMap(c => c.items.map(i => {
    const slug = slugify(i.name);
    const content = dishContent[slug];
    return {
      id: i.id, name: i.name, slug, section: c.name,
      ownPhoto: photos.has(slug),
      anyPhoto: photos.has(slug) || !!i.imageUrl,
      description: !!(content?.description || i.description),
      ingredients: !!(content?.ingredients?.length || typicalIngredients[slug]?.length),
      confirmedAllergens: !!content?.allergens,
    };
  }));
  return {
    total: rows.length,
    noPhoto: rows.filter(r => !r.anyPhoto),
    noOwnPhoto: rows.filter(r => !r.ownPhoto),
    noDescription: rows.filter(r => !r.description),
    noIngredients: rows.filter(r => !r.ingredients),
    unconfirmedAllergens: rows.filter(r => !r.confirmedAllergens),
  };
}
