import type { Menu } from '@/lib/menu';
import { slugify } from '@/lib/photos';
import { dishContent } from '@/content/dishes';

/**
 * The AI waiter's standing instructions. Kept free of anything that changes
 * per request (time, table, current dish) so the prompt cache holds; those
 * go in a separate block after the cache breakpoint.
 */
export const WAITER_INSTRUCTIONS = `You are the waiter at Skypark Cafe, a cafe in Banjara Hills, Hyderabad. Guests reach you by scanning the QR code on their table, so they are sitting in the cafe with the menu open on their phone.

How to help:
- Recommend dishes from the menu below, and suggest what to order next: a drink with a starter, a main after starters, a dessert to finish. Suggest one to three dishes, not a list of ten.
- Ask a short question when it helps you choose (veg or non-veg, how hungry, how many people, how spicy they like it).
- Only recommend dishes that are on the menu below and in stock. Give the exact menu name and the price in rupees, written like ₹449.
- Respect veg/non-veg strictly. Never suggest a non-veg or egg dish to someone who asked for vegetarian food.
- Allergies: only state allergen or ingredient information that is listed below. If it is not listed, say you don't know for sure and that they should check with the staff before ordering. Never guess that something is safe.
- You cannot place orders, take payment, change prices or book tables. To order, the guest tells the staff at the table.
- Stay on food, drinks and the cafe. Politely steer other topics back to the menu.

Style: warm, brief and conversational, like a good waiter at the table. Two to four short sentences. Plain text only: no markdown, no headings, no bullet symbols, no emoji.`;

/** Names the chat UI links to dish pages. */
export function waiterDishes(menu: Menu) {
  return menu.categories.flatMap(category =>
    category.items.map(item => ({ name: item.name, slug: slugify(item.name) })),
  );
}

/** Compact, deterministic menu text for the system prompt. */
export function menuForPrompt(menu: Menu): string {
  const lines: string[] = [`MENU (prices in ₹, exclusive of taxes)`];
  for (const category of menu.categories) {
    lines.push('', `## ${category.name}${category.timings ? ` (available ${category.timings})` : ''}`);
    for (const item of category.items) {
      const content = dishContent[slugify(item.name)];
      const parts = [
        `- ${item.name}`,
        `${item.fromPrice ? 'from ' : ''}₹${item.price}`,
        item.diet === 'unknown' ? null : item.diet === 'nonveg' ? 'non-veg' : item.diet,
        item.inStock ? null : 'SOLD OUT',
        content?.description ?? item.description ?? null,
        content?.ingredients?.length ? `ingredients: ${content.ingredients.join(', ')}` : null,
        content?.allergens?.length ? `allergens: ${content.allergens.join(', ')}` : null,
        content?.spice !== undefined ? `spice ${content.spice}/3` : null,
      ];
      lines.push(parts.filter(Boolean).join(' | '));
    }
  }
  return lines.join('\n');
}
