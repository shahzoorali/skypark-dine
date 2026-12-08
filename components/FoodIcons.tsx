/**
 * Skypark's own duotone icon set: chunky ink outline, orange + butter fills,
 * cream highlights. Drawn on a 48×48 grid so they stay crisp at any size.
 * Everything here is original artwork, free to use anywhere in the app.
 */
import type { ReactNode } from 'react';
import type { Allergen } from '@/content/dishes';

const INK = '#2B1D14';
const OR = '#FF8A3D';
const BU = '#FFD166';
const CR = '#FFF6E5';

const bowl = (fill = OR) => <path d="M6 24h36a18 16 0 0 1-36 0Z" fill={fill} />;

const DRAW = {
  pizza: <>
    <path d="M10 12Q24 4 38 12L24 42Z" fill={BU} />
    <path d="M10 12Q24 4 38 12l-2.4 5Q24 10 12.4 17Z" fill={OR} />
    <circle cx="21" cy="22" r="3" fill={OR} /><circle cx="28" cy="25" r="2.5" fill={OR} /><circle cx="24" cy="33" r="2" fill={OR} />
  </>,
  burger: <>
    <path d="M8 22Q8 8 24 8t16 14Z" fill={OR} />
    <path d="M8 25h32l-4 4-4-3-4 3-4-3-4 3-4-3-4 3Z" fill={BU} />
    <rect x="8" y="29" width="32" height="5" rx="2.5" fill={INK} />
    <rect x="8" y="35" width="32" height="7" rx="3.5" fill={OR} />
    <g stroke="none" fill={CR}><ellipse cx="18" cy="14" rx="1.6" ry="1" /><ellipse cx="25" cy="12" rx="1.6" ry="1" /><ellipse cx="31" cy="15" rx="1.6" ry="1" /></g>
  </>,
  sandwich: <>
    <path d="M8 38 24 10l16 28Z" fill={OR} />
    <path d="M13.5 35 24 16.5 34.5 35Z" fill={BU} />
    <rect x="8" y="38" width="32" height="5" rx="2" fill={OR} />
  </>,
  wrap: <>
    <path d="M14 12h20l-6 30h-8Z" fill={BU} />
    <ellipse cx="24" cy="12" rx="10" ry="4.5" fill={OR} />
    <path d="M17 11q3-5 7-1 4-4 7 1" fill="none" />
  </>,
  salad: <>
    <circle cx="16" cy="21" r="6" fill={BU} /><circle cx="32" cy="21" r="6" fill={BU} />
    <circle cx="24" cy="17" r="7" fill={BU} /><circle cx="30" cy="14" r="3" fill={OR} />
    {bowl()}
  </>,
  pasta: <>
    <path d="M36 4 29 21" />
    <path d="M10 23q3-9 7 0 4-9 7 0 4-9 7 0 4-9 7 0" fill="none" />
    {bowl()}
  </>,
  rice: <>
    <path d="M9 24Q24 4 39 24Z" fill={CR} />
    <g strokeWidth="1.6"><path d="M19 17h2M26 14h2M28 20h2M17 21h2M23 19h2" /></g>
    {bowl()}
    <path d="M30 4 36 20M38 4l-2 16" />
  </>,
  noodles: <>
    <path d="M14 18q2-8 4 0 2-8 4 0 2-8 4 0 2-8 4 0 2-8 4 0" fill="none" />
    <path d="M10 18h28l-4 24H14Z" fill={OR} />
    <path d="M18 26h12" stroke={BU} />
    <path d="M30 3 23 18M37 5l-9 13" />
  </>,
  dumpling: <>
    <path d="M6 30Q24 4 42 30Q24 40 6 30Z" fill={BU} />
    <path d="M17 18l2 5M24 15v6M31 18l-2 5" />
    <path d="M6 30Q24 34 42 30" fill="none" />
  </>,
  drumstick: <>
    <path d="M25 27 35 37" stroke={INK} strokeWidth="8" />
    <path d="M25 27 35 37" stroke={CR} strokeWidth="3.5" />
    <circle cx="38" cy="35" r="3.5" fill={CR} /><circle cx="35" cy="40" r="3.5" fill={CR} />
    <path d="M22 29C10 32 5 20 11 12 17 4 31 7 31 18c0 6-4 9-9 11Z" fill={OR} />
    <path d="M14 14q3-4 7-3" stroke={CR} fill="none" />
  </>,
  fish: <>
    <path d="M30 24 42 15v18Z" fill={BU} />
    <path d="M5 24Q18 9 33 24 18 39 5 24Z" fill={OR} />
    <circle cx="13" cy="22" r="1.6" fill={INK} />
    <path d="M21 18q3 6 0 12" fill="none" stroke={BU} />
  </>,
  prawn: <>
    <path d="M13 14C30 5 44 22 32 35c-4 5-11 4-9-3 8-4 4-14-8-12Z" fill={OR} />
    <path d="M23 32l-6 7 9-1Z" fill={BU} />
    <path d="M22 11q3 6 2 11M29 13q2 6 0 11M35 19q-1 5-4 9" fill="none" stroke={BU} />
    <path d="M13 14 4 6M14 18 4 14" />
  </>,
  curry: <>
    <path d="M6 22h36q0 18-18 18T6 22Z" fill={OR} />
    <ellipse cx="24" cy="22" rx="18" ry="4.5" fill={BU} />
    <path d="M6 24H2M42 24h4" />
    <path d="M22 21q3-6 7-3-4 4-7 3Z" fill={OR} strokeWidth="1.8" />
  </>,
  roti: <>
    <circle cx="24" cy="24" r="17" fill={BU} />
    <g fill={OR} stroke="none"><circle cx="17" cy="18" r="2.5" /><circle cx="29" cy="15" r="1.8" /><circle cx="31" cy="27" r="2.8" /><circle cx="19" cy="31" r="1.8" /><circle cx="25" cy="24" r="1.4" /></g>
  </>,
  fries: <>
    <g fill={BU}>
      <rect x="13" y="8" width="5" height="18" rx="1.5" transform="rotate(-8 15 17)" />
      <rect x="20" y="5" width="5" height="20" rx="1.5" />
      <rect x="27" y="7" width="5" height="19" rx="1.5" transform="rotate(6 29 16)" />
    </g>
    <path d="M11 21h26l-3 22H14Z" fill={OR} />
    <path d="M18 30q6 4 12 0" fill="none" stroke={CR} />
  </>,
  cupcake: <>
    <path d="M12 26h24l-4 16H16Z" fill={OR} />
    <path d="M20 27l1 15M28 27l-1 15" />
    <path d="M10 27q0-13 14-14 14 1 14 14Z" fill={BU} />
    <circle cx="24" cy="10" r="3.5" fill={OR} />
  </>,
  coldDrink: <>
    <path d="M13 12h22l-3 30H16Z" fill={CR} />
    <path d="M14 20h20l-2 22H16Z" fill={OR} />
    <rect x="18" y="23" width="5" height="5" rx="1" fill={CR} strokeWidth="1.8" /><rect x="25" y="27" width="5" height="5" rx="1" fill={CR} strokeWidth="1.8" />
    <path d="M30 3l-5 20" />
  </>,
  shake: <>
    <path d="M14 18h20l-3 25H17Z" fill={BU} />
    <path d="M12 18q0-8 6-7 2-6 6-6t6 6q6-1 6 7Z" fill={CR} />
    <circle cx="24" cy="5" r="3" fill={OR} />
    <path d="M30 2l-3 14" />
    <path d="M16 28h16" stroke={OR} />
  </>,
  mocktail: <>
    <path d="M8 10h32L24 28Z" fill={CR} />
    <path d="M12 14h24L24 28Z" fill={OR} />
    <path d="M24 28v14M16 42h16" />
    <circle cx="37" cy="10" r="5.5" fill={BU} />
    <path d="M37 10l-3.5-3M37 10h-5" strokeWidth="1.5" />
  </>,
  hotDrink: <>
    <path d="M9 18h26v11a10 10 0 0 1-10 10h-6A10 10 0 0 1 9 29Z" fill={OR} />
    <path d="M35 21a5 5 0 0 1 0 10" fill="none" />
    <path d="M17 13q-2-3 0-5t0-5M25 13q-2-3 0-5t0-5" fill="none" />
    <path d="M5 44h34" />
    <path d="M14 24h16" stroke={BU} />
  </>,
  cloche: <>
    <path d="M8 34a16 16 0 0 1 32 0Z" fill={BU} />
    <circle cx="24" cy="15.5" r="2.8" fill={OR} />
    <rect x="5" y="34" width="38" height="5" rx="2.5" fill={OR} />
    <path d="M15 27q2-5 6-7" stroke={CR} fill="none" />
  </>,
  steak: <>
    <path d="M10 18c4-9 22-11 29-3 6 7 1 20-10 22-8 2-11-4-15-5-6-2-7-8-4-14Z" fill={OR} />
    <path d="M17 20c4-3 12-4 16 0" fill="none" stroke={CR} />
    <circle cx="30" cy="27" r="3" fill={CR} />
  </>,

  // Ingredients
  chilli: <>
    <path d="M30 12c-6 2-6 10-10 16S8 38 6 40c10 2 22-4 26-14 3-6 2-12-2-14Z" fill={OR} />
    <path d="M30 12c1-4 4-6 8-6" fill="none" />
    <path d="M28 10q4 0 6 4-5 1-6-4Z" fill={BU} />
    <path d="M26 18q-2 6-6 11" stroke={CR} fill="none" />
  </>,
  garlic: <>
    <path d="M24 6c2 6 14 10 14 22 0 9-7 14-14 14S10 37 10 28C10 16 22 12 24 6Z" fill={CR} />
    <path d="M24 16c-4 8-4 18 0 26M24 16c4 8 4 18 0 26" fill="none" />
    <path d="M18 43h12" stroke={BU} />
  </>,
  lemon: <>
    <circle cx="24" cy="24" r="17" fill={BU} />
    <circle cx="24" cy="24" r="12" fill={CR} />
    <path d="M24 12v24M12 24h24M15.5 15.5l17 17M32.5 15.5l-17 17" stroke={BU} strokeWidth="2" />
  </>,
  leaf: <>
    <path d="M8 40C6 20 22 6 42 6c0 20-14 36-34 34Z" fill={BU} />
    <path d="M8 40 30 18M18 30v-8M24 24h8" fill="none" />
  </>,
  cheese: <>
    <path d="M6 20 32 8l10 12v18H6Z" fill={BU} />
    <path d="M6 20h36" />
    <g fill={OR}><circle cx="14" cy="29" r="3" /><circle cx="27" cy="32" r="2.5" /><circle cx="34" cy="26" r="2" /></g>
  </>,
  tomato: <>
    <circle cx="24" cy="27" r="16" fill={OR} />
    <path d="M24 11l-5-4 3 6-7 1 7 2-1 5 3-4 3 4-1-5 7-2-7-1 3-6Z" fill={BU} strokeWidth="1.8" />
    <path d="M14 26q1-6 6-8" stroke={CR} fill="none" />
  </>,
  onion: <>
    <path d="M24 8c4 6 16 10 16 20a16 14 0 0 1-32 0c0-10 12-14 16-20Z" fill={OR} />
    <path d="M24 8V3M20 42l-2 3M28 42l2 3" />
    <path d="M24 14c-6 8-6 20 0 28M24 14c6 8 6 20 0 28" fill="none" stroke={BU} />
  </>,
  spice: <>
    <path d="M6 30h36a18 12 0 0 1-36 0Z" fill={OR} />
    <path d="M10 30q14-16 28 0Z" fill={BU} />
    <path d="M36 8l-14 16" strokeWidth="4" /><path d="M36 8l-14 16" stroke={BU} strokeWidth="1.5" />
  </>,

  // Interface
  heart: <>
    <path d="M24 41C10 32 5 24 5 17a9.5 9.5 0 0 1 19-3 9.5 9.5 0 0 1 19 3c0 7-5 15-19 24Z" fill={OR} />
    <path d="M12 15q1-4 5-4" stroke={CR} fill="none" />
  </>,
  heartEmpty: <>
    <path d="M24 41C10 32 5 24 5 17a9.5 9.5 0 0 1 19-3 9.5 9.5 0 0 1 19 3c0 7-5 15-19 24Z" fill={CR} />
  </>,
  bell: <>
    <path d="M7 34a17 17 0 0 1 34 0Z" fill={BU} />
    <rect x="4" y="34" width="40" height="6" rx="3" fill={OR} />
    <path d="M24 17v-5M20 11h8" />
    <path d="M15 27q2-5 7-6" stroke={CR} fill="none" />
    <path d="M40 6l1.5 4 4 1.5-4 1.5L40 17l-1.5-4-4-1.5 4-1.5Z" fill={OR} strokeWidth="1.5" />
  </>,
  search: <>
    <circle cx="20" cy="20" r="12" fill={BU} />
    <path d="M29 29l11 11" strokeWidth="5" />
    <path d="M29 29l11 11" stroke={OR} strokeWidth="2" />
    <path d="M14 17q2-4 6-4" stroke={CR} fill="none" />
  </>,
  gift: <>
    <rect x="7" y="18" width="34" height="24" rx="3" fill={OR} />
    <rect x="5" y="13" width="38" height="8" rx="2" fill={BU} />
    <path d="M24 13v29" stroke={BU} strokeWidth="5" /><path d="M21.5 13v29M26.5 13v29" />
    <path d="M24 13c-4-8-13-7-10-1 1 2 6 1 10 1Zm0 0c4-8 13-7 10-1-1 2-6 1-10 1Z" fill={BU} />
  </>,

  // Allergens
  wheat: <>
    <path d="M24 44V12" />
    <g fill={BU}>
      <ellipse cx="24" cy="9" rx="3" ry="5" />
      <ellipse cx="19" cy="17" rx="3" ry="5.5" transform="rotate(-35 19 17)" /><ellipse cx="29" cy="17" rx="3" ry="5.5" transform="rotate(35 29 17)" />
      <ellipse cx="19" cy="26" rx="3" ry="5.5" transform="rotate(-35 19 26)" /><ellipse cx="29" cy="26" rx="3" ry="5.5" transform="rotate(35 29 26)" />
      <ellipse cx="19" cy="35" rx="3" ry="5.5" transform="rotate(-35 19 35)" /><ellipse cx="29" cy="35" rx="3" ry="5.5" transform="rotate(35 29 35)" />
    </g>
  </>,
  milk: <>
    <path d="M18 5h12v6l4 6v24a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V17l4-6Z" fill={CR} />
    <path d="M14 23h20v11H14Z" fill={OR} />
    <path d="M18 11h12" />
    <path d="M20 28q4-3 8 0" stroke={CR} fill="none" />
  </>,
  egg: <>
    <path d="M10 26c-5-9 4-17 12-15 6-6 18-2 17 8 7 6 2 17-8 17-5 4-15 4-17-2-6-1-8-5-4-8Z" fill={CR} />
    <circle cx="24" cy="25" r="7" fill={BU} />
    <path d="M21 22q2-2 4-1" stroke={CR} fill="none" />
  </>,
  peanut: <>
    <path d="M17 7c7-4 14 2 11 9-2 4 6 8 4 17-2 9-14 10-17 2-1-7 6-10 3-14-5-4-6-11-1-14Z" fill={BU} />
    <g fill={OR} stroke="none"><circle cx="20" cy="12" r="1.3" /><circle cx="24" cy="15" r="1.3" /><circle cx="23" cy="30" r="1.3" /><circle cx="27" cy="34" r="1.3" /><circle cx="27" cy="26" r="1.3" /></g>
  </>,
  almond: <>
    <path d="M24 5c11 8 13 25 0 38C11 30 13 13 24 5Z" fill={OR} />
    <path d="M24 12q-4 12 0 24" fill="none" stroke={BU} />
  </>,
  soy: <>
    <path d="M8 34C4 26 14 18 22 16 32 12 42 10 42 16c0 8-12 12-20 18-6 5-12 6-14 0Z" fill={BU} />
    <g fill={OR}><circle cx="15" cy="29" r="4" /><circle cx="24" cy="22.5" r="4" /><circle cx="33" cy="17" r="3.6" /></g>
  </>,
  wine: <>
    <path d="M14 5h20q2 17-10 19Q12 22 14 5Z" fill={CR} />
    <path d="M14.4 13h19.2q-1 10-9.6 11-8.6-1-9.6-11Z" fill={OR} />
    <path d="M24 24v16M16 42h16" />
  </>,
  sesame: <>
    <g fill={BU}>
      <path d="M14 10q5 2 4 8-5-1-4-8Z" /><path d="M30 8q5 3 3 9-5-2-3-9Z" /><path d="M22 20q6 2 4 9-6-2-4-9Z" />
      <path d="M10 28q5 3 3 9-5-2-3-9Z" /><path d="M33 26q5 3 3 9-5-2-3-9Z" /><path d="M21 34q6 2 4 9-6-2-4-9Z" />
    </g>
    <circle cx="40" cy="12" r="2" fill={BU} /><circle cx="8" cy="20" r="2" fill={BU} />
  </>,
  mustard: <>
    <path d="M21 3h6l2 8H19Z" fill={OR} />
    <rect x="14" y="11" width="20" height="32" rx="6" fill={BU} />
    <rect x="17" y="21" width="14" height="12" rx="2" fill={OR} />
    <circle cx="24" cy="27" r="2.5" fill={BU} strokeWidth="1.8" />
  </>,
  celery: <>
    <path d="M17 44V20M24 44V16M31 44V20" />
    <g fill={BU}><circle cx="15" cy="15" r="5" /><circle cx="24" cy="10" r="6" /><circle cx="33" cy="15" r="5" /></g>
    <path d="M13 44h22" />
  </>,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof DRAW;

export function FoodIcon({ name, size = 48, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true"
      stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none"
    >
      {DRAW[name]}
    </svg>
  );
}

/** Picks an icon from a menu section name, so new PetPooja sections get one too. */
export function categoryIcon(name: string): IconName {
  const n = name.toLowerCase();
  const rules: [RegExp, IconName][] = [
    [/pizza/, 'pizza'], [/burger/, 'burger'], [/sandwich/, 'sandwich'], [/wrap|roll/, 'wrap'],
    [/salad/, 'salad'], [/pasta/, 'pasta'], [/noodle/, 'noodles'], [/rice|pulao|biryani/, 'rice'],
    [/sea-?food|prawn/, 'prawn'], [/fish/, 'fish'], [/chinese/, 'dumpling'], [/starter/, 'drumstick'],
    [/roti|naan|bread|paratha/, 'roti'], [/side|fries/, 'fries'], [/dessert|sweet|cake/, 'cupcake'],
    [/shake/, 'shake'], [/mocktail|cocktail/, 'mocktail'], [/hot bev|coffee|tea/, 'hotDrink'],
    [/cold bev|juice|drink|beverage/, 'coldDrink'], [/sizzler|steak|grill/, 'steak'],
    [/indian/, 'curry'], [/main/, 'cloche'],
  ];
  return rules.find(([re]) => re.test(n))?.[1] ?? 'cloche';
}

/** 3D category art in public/icons/3d (256px WebP). */
export function categoryArt(name: string): string {
  const n = name.toLowerCase();
  const rules: [RegExp, string][] = [
    [/pizza/, 'pizza'], [/burger/, 'burger'], [/sandwich/, 'sandwich'], [/wrap|roll/, 'burrito'],
    [/salad/, 'ingredients'], [/pasta/, 'chef-female'], [/noodle/, 'noodles-ramen'], [/rice|pulao|biryani/, 'rice'],
    [/sea-?food|prawn|fish/, 'sushi'], [/chinese/, 'dumplings'], [/continental starter/, 'hot-dog'],
    [/starter|sizzler|grill/, 'barbeque'], [/roti|naan|bread|paratha/, 'food-preparation'], [/side|fries/, 'french-fries'],
    [/dessert|sweet|cake/, 'ice-cream'], [/shake/, 'smoothie'], [/mocktail|cocktail|juice/, 'juice'],
    [/hot bev|coffee|tea/, 'coffee'], [/cold bev|drink|beverage/, 'soft-drink'], [/indian/, 'chef-male'],
    [/main/, 'fork-and-knife'],
  ];
  return `/icons/3d/${rules.find(([re]) => re.test(n))?.[1] ?? 'restaurant'}.webp`;
}

export function CategoryArt({ name, size = 64, className }: { name: string; size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={categoryArt(name)} alt="" width={size} height={size} className={className} loading="lazy" decoding="async" />;
}

/** Picks an icon for a free-text ingredient from content/dishes.ts. */
export function ingredientIcon(name: string): IconName {
  const n = name.toLowerCase();
  const rules: [RegExp, IconName][] = [
    [/chilli|chili|pepper|peri|jalape/, 'chilli'], [/garlic|ginger/, 'garlic'], [/lemon|lime|orange/, 'lemon'],
    [/tomato/, 'tomato'], [/onion|shallot/, 'onion'], [/cheese|paneer|cheddar|mozz/, 'cheese'],
    [/milk|cream|butter|ghee|curd|yog/, 'milk'], [/egg|mayo/, 'egg'], [/prawn|shrimp/, 'prawn'], [/fish/, 'fish'],
    [/chicken|mutton|lamb|wing/, 'drumstick'], [/beef|steak/, 'steak'], [/bread|bun|flour|wheat/, 'wheat'],
    [/rice/, 'rice'], [/noodle|pasta|spaghetti|penne/, 'pasta'], [/peanut/, 'peanut'], [/cashew|almond|nut/, 'almond'],
    [/soy/, 'soy'], [/sesame/, 'sesame'], [/mustard/, 'mustard'], [/potato|fries/, 'fries'],
    [/paprika|masala|spice|cumin|turmeric|salt/, 'spice'],
  ];
  return rules.find(([re]) => re.test(n))?.[1] ?? 'leaf';
}

export const ALLERGEN_ICON: Record<Allergen, IconName> = {
  gluten: 'wheat', shellfish: 'prawn', dairy: 'milk', egg: 'egg', fish: 'fish',
  peanuts: 'peanut', nuts: 'almond', soy: 'soy', sulphite: 'wine', sesame: 'sesame',
  mustard: 'mustard', celery: 'celery',
};
