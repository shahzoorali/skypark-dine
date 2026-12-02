/**
 * Editorial content for dish pages — everything PetPooja does not hold.
 *
 * PetPooja owns name, price, diet, stock and (sometimes) a one-line
 * description. Everything a guest wants before ordering — what is in it,
 * allergens, how hot it is, more photos, a short clip — lives here, keyed by
 * the same slug as photos and 3D models (`slugify(name)`; `npm run shotlist`
 * prints them).
 *
 * Every field is optional. A dish with no entry still gets a page; sections
 * with nothing to say are simply not rendered.
 *
 * Gallery media go in public/menu/gallery/<slug>/… — keep photos ~1600px on
 * the long edge, and videos short (≤15 s), muted-friendly, MP4/H.264, ≤4 MB.
 */

export type Allergen =
  | 'gluten' | 'dairy' | 'egg' | 'nuts' | 'peanuts'
  | 'soy' | 'fish' | 'shellfish' | 'sesame' | 'mustard' | 'celery' | 'sulphite';

export type GalleryMedia =
  | { type: 'photo'; src: string; alt: string }
  | { type: 'video'; src: string; poster?: string; alt: string };

export interface DishContent {
  /** Longer story than PetPooja's line; shown instead of it when present. */
  description?: string;
  ingredients?: string[];
  /**
   * Kitchen-CONFIRMED allergens. Only fill this in once the chef has checked
   * the recipe: the page then shows them as confirmed. Leave it out and the
   * page shows the typical estimate from lib/allergens.ts, labelled as such.
   */
  allergens?: Allergen[];
  /** 0 = not spicy … 3 = very hot. */
  spice?: 0 | 1 | 2 | 3;
  /** e.g. "Serves 1", "Good to share between 2". */
  portion?: string;
  /** Kitchen time, minutes. */
  prepMinutes?: number;
  /** Shown after the main photo. */
  gallery?: GalleryMedia[];
  /** Slugs of dishes that go well with this one. */
  pairsWith?: string[];
}

export const dishContent: Record<string, DishContent> = {
  // Example entry — replace with the kitchen's real recipe notes.
  'peri-peri-chicken-wings': {
    description:
      'Wings marinated overnight in our house peri-peri, chargrilled and finished with a squeeze of lime.',
    ingredients: ['Chicken wings', 'Peri-peri chilli', 'Garlic', 'Lemon', 'Smoked paprika', 'Oregano'],
    spice: 2,
    portion: 'Good to share between 2',
    prepMinutes: 15,
    pairsWith: ['chicken-chips'],
  },
};
