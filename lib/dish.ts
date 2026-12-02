import { getMenu } from '@/lib/petpooja';
import { slugify } from '@/lib/photos';
import { dishContent, type DishContent } from '@/content/dishes';
import type { Menu, MenuCategory, MenuItem } from '@/lib/menu';

export interface Dish {
  item: MenuItem;
  category: MenuCategory;
  slug: string;
  content: DishContent;
  source: Menu['source'];
}

/** Looks a dish up on the current menu by its URL slug. */
export async function findDish(slug: string, tableNo?: string): Promise<Dish | undefined> {
  const menu = await getMenu({ tableNo });
  for (const category of menu.categories) {
    const item = category.items.find(candidate => slugify(candidate.name) === slug);
    if (item) {
      return { item, category, slug, content: dishContent[slug] ?? {}, source: menu.source };
    }
  }
  return undefined;
}

/** Explicit pairings first, then neighbours from the same section. */
export async function relatedDishes(dish: Dish, limit = 4): Promise<MenuItem[]> {
  const menu = await getMenu();
  const all = menu.categories.flatMap(category => category.items);
  const bySlug = new Map(all.map(item => [slugify(item.name), item]));

  const picked: MenuItem[] = [];
  for (const slug of dish.content.pairsWith ?? []) {
    const item = bySlug.get(slug);
    if (item && item.inStock) picked.push(item);
  }
  for (const item of dish.category.items) {
    if (picked.length >= limit) break;
    if (item.id !== dish.item.id && item.inStock && !picked.includes(item)) picked.push(item);
  }
  return picked.slice(0, limit);
}
