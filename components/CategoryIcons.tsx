/**
 * Skypark category icons: bold charcoal outlines with flat brand colours
 * (orange, gold, cream). Drawn on a 24-unit grid; crisp at any size.
 */
import type { ReactNode } from 'react';

const INK = '#2D2D2D';
const OR = '#F37021'; // Skypark orange
const ORT = '#FAB487'; // orange tint
const GO = '#D4A847'; // Skypark gold
const GOT = '#EED9A0'; // gold tint
const CR = '#FFF8EE'; // cream white

const ICONS = {
  pizza: (
    <>
      <path d="M3 6.5Q12 2 21 6.5L12 22Z" fill={GOT} />
      <path d="M3 6.5Q12 2 21 6.5L19.9 8.6Q12 4.8 4.1 8.6Z" fill={GO} />
      <circle cx="10" cy="10.5" r="1.4" fill={OR} />
      <circle cx="14.2" cy="12" r="1.4" fill={OR} />
      <circle cx="12" cy="16.2" r="1.2" fill={OR} />
      <path d="M3 6.5Q12 2 21 6.5L12 22Z" fill="none" />
    </>
  ),
  burger: (
    <>
      <path d="M4 11.5a8 6.5 0 0 1 16 0Z" fill={GO} />
      <path d="M6.5 8.5q2-2.5 5.5-2.6" fill="none" stroke={CR} />
      <path d="M3.5 13q2 1.6 4.25 0t4.25 0 4.25 0 4.25 0" fill={GOT} />
      <rect x="3.5" y="13.8" width="17" height="2.8" rx="1.4" fill={OR} />
      <rect x="4" y="17.4" width="16" height="3.6" rx="1.8" fill={GO} />
    </>
  ),
  sandwich: (
    <>
      <path d="M5.2 10.5H4.6a2.6 2.6 0 0 1 0-5.2C6 3.6 8.6 3 12 3s6 .6 7.4 2.3a2.6 2.6 0 0 1 0 5.2h-.6Z" fill={GO} />
      <path d="M6.6 9.2q-1.6-.2-1.4-1.6.4-1.2 1.8-1.4Q9 5.2 12 5.2t5 1q1.4.2 1.8 1.4.2 1.4-1.4 1.6Z" fill={GOT} stroke="none" />
      <path d="M3.4 12q1.6 1.6 3.2 0t3.2 0 3.2 0 3.2 0 3.2 0 1.2 0" fill={GOT} />
      <rect x="3.6" y="12.6" width="16.8" height="2.6" rx="1.3" fill={OR} />
      <rect x="4.2" y="16" width="15.6" height="4.8" rx="1.6" fill={GO} />
      <path d="M6 18.2h12" fill="none" stroke={GOT} />
    </>
  ),
  wrap: (
    <g transform="rotate(-30 12 12)">
      <rect x="2.5" y="8.2" width="16" height="7.6" rx="3.8" fill={GOT} />
      <path d="M2.5 12a3.8 3.8 0 0 1 3.8-3.8H9v7.6H6.3A3.8 3.8 0 0 1 2.5 12Z" fill={CR} />
      <ellipse cx="18.3" cy="12" rx="2.6" ry="3.8" fill={OR} />
      <path d="M17.6 10.6l1.4 1.4M17.6 13.2l1.2-.8" fill="none" stroke={GOT} />
    </g>
  ),
  salad: (
    <>
      <path d="M5.5 11.5c-.3-3 2.6-5.3 5-4.2 1.2-2.3 5.6-2 6.2.9 2.2-.2 3.4 1.8 2.3 3.3Z" fill={GOT} />
      <circle cx="9" cy="9.6" r="1.5" fill={OR} />
      <circle cx="15.2" cy="9.2" r="1.2" fill={OR} />
      <path d="M2.8 11.5h18.4a9.2 8 0 0 1-18.4 0Z" fill={OR} />
      <path d="M5.2 14.2q2.2 3.5 6.8 3.9" fill="none" stroke={ORT} />
    </>
  ),
  pasta: (
    <>
      <ellipse cx="11" cy="17.5" rx="9" ry="3.6" fill={CR} />
      <path d="M5 16.6c0-3.8 2.8-6 6-6s6 2.2 6 6Z" fill={GOT} />
      <path d="M7.5 15.8q1.5-3 3.5-3t3.5 3M9.3 15.9q1-1.4 1.7-1.4t1.7 1.4" fill="none" stroke={GO} />
      <circle cx="11" cy="11.6" r="1.3" fill={OR} />
      <path d="M20.5 3l-3.4 9.5M18.6 2.6l-.9 2.6M22.4 3.3l-.9 2.6M18.6 5.2l2.9 1" fill="none" />
    </>
  ),
  rice: (
    <>
      <path d="M4.3 11.5c.9-3.7 4.2-5.6 7.7-5.6s6.8 1.9 7.7 5.6Z" fill={CR} />
      <path d="M9 9.2l.8.3M12.4 8l.8.3M14.8 9.5l.8.3M7.6 10.6l.8.3" fill="none" strokeWidth="1.1" />
      <path d="M2.8 11.5h18.4a9.2 8 0 0 1-18.4 0Z" fill={GO} />
      <path d="M5.2 14.2q2.2 3.5 6.8 3.9" fill="none" stroke={GOT} />
      <path d="M2.8 11.5h18.4" fill="none" />
    </>
  ),
  noodles: (
    <>
      <path d="M16 2.2l-3.4 9M21.4 4.4L14.6 11" fill="none" />
      <path d="M7.4 11.5c.2-2 .9-2.7 1.4-2.7s.6 1.6 1.2 1.6.8-2.2 1.6-2.2.8 1.8 1.4 1.8" fill="none" stroke={GO} strokeWidth="1.4" />
      <path d="M2.8 11.5h18.4a9.2 8 0 0 1-18.4 0Z" fill={OR} />
      <path d="M2.8 13.4h18.2" fill="none" stroke={CR} strokeWidth="1.2" />
      <path d="M5.4 15.4q2.2 3 6.6 3.3" fill="none" stroke={ORT} />
    </>
  ),
  dumpling: (
    <>
      <rect x="2.8" y="15" width="18.4" height="5.6" rx="1.6" fill={GO} />
      <path d="M2.8 17.8h18.4M7.5 15v5.6M12 15v5.6M16.5 15v5.6" fill="none" strokeWidth="1.1" />
      <path d="M4 15c0-5 3.6-8.5 8-8.5S20 10 20 15Z" fill={CR} />
      <path d="M12 6.5v2.5M9.3 7.2l1 2.1M14.7 7.2l-1 2.1" fill="none" strokeWidth="1.2" />
      <path d="M6.3 13.4q.4-2.6 2.6-4" fill="none" stroke={GOT} />
    </>
  ),
  fish: (
    <>
      <path d="M17.2 12l4.3-4v8Z" fill={ORT} />
      <path d="M2.5 12c3.8-6.6 11-6.6 14.7 0-3.7 6.6-10.9 6.6-14.7 0Z" fill={OR} />
      <path d="M9.2 7.4q1.8-2.4 3.6-1.2l-.6 1.8M11 12.2q1 1.6 0 3.2" fill="none" />
      <circle cx="6.4" cy="11" r=".9" fill={INK} stroke="none" />
      <path d="M5 14q2.4 2 5.2 2" fill="none" stroke={ORT} />
    </>
  ),
  drumstick: (
    <g transform="rotate(40 12 12)">
      <rect x="10.8" y="13.2" width="2.4" height="5.8" fill={CR} />
      <circle cx="10.7" cy="20" r="1.6" fill={CR} />
      <circle cx="13.3" cy="20" r="1.6" fill={CR} />
      <path d="M12 2.4c3.6 0 6 2.8 6 6.4 0 3-2.4 5.2-6 5.2s-6-2.2-6-5.2c0-3.6 2.4-6.4 6-6.4Z" fill={OR} />
      <path d="M8.6 7q.8-2.4 3-2.8" fill="none" stroke={ORT} />
    </g>
  ),
  roti: (
    <>
      <circle cx="14.2" cy="10" r="7.2" fill={GO} />
      <circle cx="10.6" cy="13.6" r="7.6" fill={GOT} />
      <ellipse cx="8.4" cy="12" rx="1.3" ry=".9" fill={GO} stroke="none" />
      <ellipse cx="12.6" cy="16.2" rx="1.5" ry="1" fill={GO} stroke="none" />
      <ellipse cx="13.2" cy="11.2" rx=".9" ry=".7" fill={GO} stroke="none" />
      <ellipse cx="8.6" cy="16.8" rx=".8" ry=".6" fill={GO} stroke="none" />
    </>
  ),
  fries: (
    <>
      <path d="M7 11V3.5h2V11M10.2 11V2h2v9M13.4 11V3h2v8M16.4 11V5h1.8v6M5 11V6h1.8v5" fill={GO} />
      <path d="M4.2 10.5h15.6l-2 11h-11.6Z" fill={OR} />
      <path d="M8.3 10.5q3.7 4.4 7.4 0" fill={CR} />
    </>
  ),
  coldDrink: (
    <>
      <path d="M13 6.2l1.6-4h3.6" fill="none" />
      <path d="M5.8 8h12.4l-1.6 13.5H7.4Z" fill={OR} />
      <path d="M6.4 12.5h11.2l-.5 4H6.9Z" fill={CR} />
      <rect x="4.6" y="5.6" width="14.8" height="2.6" rx="1.1" fill={GO} />
    </>
  ),
  shake: (
    <>
      <path d="M13.2 4.6l1.8-3h3" fill="none" />
      <path d="M7 9h10l-1.3 12.5H8.3Z" fill={ORT} />
      <path d="M7.6 14.5h8.8" fill="none" stroke={OR} strokeWidth="1.2" />
      <path d="M6 9.4c-.2-2.6 1.4-3.6 2.8-3.4.6-2 5.2-2.2 6.2.2 1.6-.2 3.2 1 3 3.2Z" fill={CR} />
      <circle cx="11" cy="4.3" r="1.5" fill={OR} />
    </>
  ),
  mocktail: (
    <>
      <path d="M3.5 5h15L11 13.5Z" fill={ORT} />
      <path d="M5.6 7.4h10.8L11 13.5Z" fill={OR} />
      <path d="M11 13.5v7M7 20.5h8" fill="none" />
      <circle cx="18.6" cy="5" r="2.8" fill={GO} />
      <path d="M18.6 3v4M16.8 5h3.6" fill="none" stroke={GOT} strokeWidth="1" />
    </>
  ),
  hotDrink: (
    <>
      <path d="M8 2.6q-1.2 1.4 0 2.8t0 2.8M11.4 2.2q-1.2 1.4 0 2.8t0 2.8" fill="none" stroke={GO} />
      <ellipse cx="11" cy="20.4" rx="8.8" ry="1.9" fill={CR} />
      <path d="M17.2 11.4h1.4a2.6 2.6 0 0 1 0 5.2h-2" fill="none" />
      <path d="M4 9.5h13.2v3.8a6.6 6 0 0 1-13.2 0Z" fill={OR} />
      <path d="M6.2 13.2q.6 2.6 3 3.4" fill="none" stroke={ORT} />
    </>
  ),
  curry: (
    <>
      <path d="M9 2.4q-1.2 1.4 0 2.8t0 2.8M13.4 2.4q-1.2 1.4 0 2.8t0 2.8" fill="none" stroke={GO} />
      <path d="M2.6 13.5q-1.4-.2-1-1.6M21.4 13.5q1.4-.2 1-1.6" fill="none" />
      <path d="M4.2 11h15.6c0 6.4-3.2 9.6-7.8 9.6S4.2 17.4 4.2 11Z" fill={OR} />
      <rect x="2.8" y="9" width="18.4" height="2.6" rx="1.3" fill={GO} />
      <path d="M6.6 14q.6 3 3.2 4" fill="none" stroke={ORT} />
    </>
  ),
  cake: (
    <>
      <path d="M3 11.5h18v8.5H3Z" fill={GOT} />
      <rect x="3" y="14.6" width="18" height="2" fill={OR} strokeWidth="1.1" />
      <path d="M3 11.5L15.5 5.5 21 11.5Z" fill={CR} />
      <path d="M3 11.5q1.4 2 2.8 0t2.8 0 2.8 0 2.8 0 2.8 0 2.8 0" fill={CR} />
      <circle cx="15.5" cy="4.6" r="1.7" fill={OR} />
    </>
  ),
  cloche: (
    <>
      <path d="M3.8 16.8a8.2 8.2 0 0 1 16.4 0Z" fill={GO} />
      <path d="M7.2 13.6q1.2-3 4.4-3.6" fill="none" stroke={GOT} />
      <circle cx="12" cy="7.4" r="1.4" fill={GO} />
      <rect x="2" y="16.8" width="20" height="2.8" rx="1.4" fill={CR} />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type CategoryIconName = keyof typeof ICONS;

export function categoryIconName(category: string): CategoryIconName {
  const n = category.toLowerCase();
  const rules: [RegExp, CategoryIconName][] = [
    [/pizza/, 'pizza'], [/burger/, 'burger'], [/sandwich/, 'sandwich'], [/wrap|roll/, 'wrap'],
    [/salad/, 'salad'], [/pasta/, 'pasta'], [/noodle/, 'noodles'], [/rice|pulao|biryani/, 'rice'],
    [/sea-?food|prawn|fish/, 'fish'], [/chinese/, 'dumpling'], [/starter/, 'drumstick'],
    [/roti|naan|bread|paratha/, 'roti'], [/side|fries/, 'fries'], [/dessert|sweet|cake/, 'cake'],
    [/shake/, 'shake'], [/mocktail|cocktail|juice/, 'mocktail'], [/hot bev|coffee|tea/, 'hotDrink'],
    [/cold bev|drink|beverage/, 'coldDrink'], [/indian/, 'curry'], [/main/, 'cloche'],
  ];
  return rules.find(([re]) => re.test(n))?.[1] ?? 'cloche';
}

/**
 * Photo-style food pictures (POC: taken from Swiggy's "What's on your mind?"
 * strip — replace with licensed or own photos before launch). Categories with
 * no match fall back to the drawn icons above.
 */
const PHOTOS: [RegExp, string][] = [
  [/pizza/, 'pizzas'], [/burger/, 'burgers'], [/shawarma|sandwich|sub\b/, 'shawarma'], [/wrap|roll|frank/, 'rolls'],
  [/salad/, 'salad'], [/pasta/, 'pasta'], [/noodle|hakka/, 'noodles'], [/biryani|rice|pulao/, 'biryani'],
  [/momo|dumpling|dim ?sum/, 'momos'], [/chinese|oriental|asian|wok/, 'chinese'], [/dosa|south/, 'dosa'],
  [/idli/, 'idli'], [/khichdi/, 'khichdi'], [/roti|naan|bread|paratha|kulcha|indian|curry|tandoor/, 'north-indian'],
  [/ice ?cream|sundae|gelato|scoop/, 'ice-cream'], [/pastr|bakery|bake/, 'pastry'], [/cake/, 'cakes'],
  [/dessert|sweet|brownie|waffle/, 'dessert'], [/shake|smoothie|thick/, 'shake'],
  // No exact picture: nearest look-alike so the grid stays all-photo.
  [/sea-?food|prawn|fish/, 'chinese'], [/continental/, 'pasta'], [/side/, 'salad'],
  [/beverage|drink|mocktail|juice|coffee|tea/, 'shake'],
];

export function categoryPhoto(category: string): string | undefined {
  const n = category.toLowerCase();
  const file = PHOTOS.find(([re]) => re.test(n))?.[1];
  return file ? `/icons/food/${file}.webp` : undefined;
}

export function CategoryIcon({ name, size = 64, className }: { name: string; size?: number; className?: string }) {
  const photo = categoryPhoto(name);
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photo} alt="" width={size} height={size} className={`${className ?? ''} cat-photo`} loading="lazy" decoding="async" />;
  }
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      stroke={INK}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ICONS[categoryIconName(name)]}
    </svg>
  );
}

/** Every icon, for the preview sheet. */
export const CATEGORY_ICON_NAMES = Object.keys(ICONS) as CategoryIconName[];
export function CategoryIconByKey({ icon, size = 64 }: { icon: CategoryIconName; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} stroke={INK} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      {ICONS[icon]}
    </svg>
  );
}
