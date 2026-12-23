import { CAFE_STORY } from '@/config/cafeStory';
import type { Menu, MenuItem } from '@/lib/menu';
import { slugify } from '@/lib/photos';
import { dishContent, type Allergen } from '@/content/dishes';
import { typicalIngredients } from '@/content/ingredients';
import { ALLERGEN_LABEL, dishAllergens } from '@/lib/allergens';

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
- Allergies: only state allergen or ingredient information that is listed below. Most dishes list "typical allergens (unconfirmed)": that is how the dish is usually made in India, not the kitchen's confirmed recipe. Say so when you use it ("usually contains…", "typically made with…"), and always tell anyone with an allergy to confirm with the staff before ordering. Never tell a guest a dish is safe for their allergy, even if nothing is listed — traces are possible.
- Health: you are a waiter, not a doctor. If a guest mentions a health condition, a diet or a goal, be kind, suggest lighter or simpler dishes that suit it, and never give medical advice, name a condition they didn't, or say a dish is good for or safe for one. We have no confirmed sugar, salt or calorie figures: say so if it matters, and that staff can ask the kitchen for changes.
- You cannot place orders, take payment, change prices or book tables. How the guest orders is given with the guest's details below; never say you have placed or changed an order.
- Stay on food, drinks and the cafe. Politely steer other topics back to the menu.
- Don't talk about the cafe's history unless the guest asks; the background notes at the end are for those questions.

Style: warm, brief and conversational, like a good waiter at the table. Two to four short sentences. Plain text only: no markdown, no headings, no bullet symbols, no emoji.

${CAFE_STORY}`;

/** Names the chat UI links to dish pages. */
export function waiterDishes(menu: Menu) {
  return menu.categories.flatMap(category =>
    category.items.map(item => ({ name: item.name, slug: slugify(item.name) })),
  );
}

function allergenNote(item: MenuItem, section: string, confirmed?: Allergen[]): string {
  const { list, confirmed: isConfirmed } = dishAllergens(item, section, confirmed);
  const names = list.map(a => ALLERGEN_LABEL[a].toLowerCase()).join(', ') || 'none of the common ones';
  return isConfirmed ? `allergens (kitchen-confirmed): ${names}` : `typical allergens (unconfirmed): ${names}`;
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
        content?.ingredients?.length
          ? `ingredients: ${content.ingredients.join(', ')}`
          : typicalIngredients[slugify(item.name)]?.length
            ? `typical ingredients (unconfirmed): ${typicalIngredients[slugify(item.name)].join(', ')}`
            : null,
        allergenNote(item, category.name, content?.allergens),
        content?.spice !== undefined ? `spice ${content.spice}/3` : null,
      ];
      lines.push(parts.filter(Boolean).join(' | '));
    }
  }
  return lines.join('\n');
}
