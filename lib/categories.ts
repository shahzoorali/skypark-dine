import type { Menu, MenuCategory } from '@/lib/menu';
import { itemPhoto, slugify } from '@/lib/photos';

export function categorySlug(category: MenuCategory): string {
  return slugify(category.name);
}

export function findCategory(menu: Menu, slug: string): MenuCategory | undefined {
  return menu.categories.find(category => categorySlug(category) === slug);
}

export interface CategoryTile {
  slug: string;
  name: string;
  count: number;
  available: number;
  photo?: string;
  timings?: string;
}

/** Tile data for the home screen: a representative photo and counts. */
export function categoryTiles(menu: Menu): CategoryTile[] {
  return menu.categories.map(category => {
    const photo = category.items
      .filter(item => item.inStock)
      .concat(category.items)
      .map(item => itemPhoto(item, menu.source))
      .find(Boolean);
    return {
      slug: categorySlug(category),
      name: category.name,
      count: category.items.length,
      available: category.items.filter(item => item.inStock).length,
      photo,
      timings: category.timings,
    };
  });
}

export function withQuery(href: string, params: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
  return query.size ? `${href}?${query}` : href;
}
