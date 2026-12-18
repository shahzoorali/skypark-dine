/**
 * Merchandise — every product from allthatshop.in.
 *
 * The shop has no public API; its homepage embeds the full catalogue in
 * Next.js's __NEXT_DATA__ script, so we read `props.pageProps.products`.
 * Cached per server for an hour; a failed refresh keeps the last good list.
 */

export type MerchItem = {
  id: string;
  title: string;
  price: string;
  image: string | null;
  family: string | null;
  inStock: boolean;
  /** The product on allthatshop.in (where it is bought). */
  url: string;
  slug: string;
  brand: string | null;
  description: string | null;
  /** Every photo, main first. */
  images: string[];
  video: string | null;
  colors: { name: string; hex: string | null; image: string | null }[];
  sizes: string[];
};

export type MerchResult = { items: MerchItem[]; live: boolean };

export const SHOP_URL = 'https://allthatshop.in';
const TTL_MS = 60 * 60 * 1000;
const RETRY_MS = 5 * 60 * 1000;

let cached: { at: number; ttl: number; value: MerchResult } | undefined;
let inflight: Promise<MerchResult> | undefined;

export async function getMerch(): Promise<MerchResult> {
  if (cached && Date.now() - cached.at < cached.ttl) return cached.value;
  inflight ??= fetchMerch()
    .then(value => {
      if (value.live || !cached?.value.live) cached = { at: Date.now(), ttl: value.live ? TTL_MS : RETRY_MS, value };
      else cached = { ...cached, at: Date.now(), ttl: RETRY_MS };
      return cached.value;
    })
    .finally(() => { inflight = undefined; });
  return inflight;
}

const str = (v: unknown, max = 120) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const https = (v: unknown) => {
  const s = str(v, 500);
  try { return s && new URL(s).protocol === 'https:' ? s : null; } catch { return null; }
};

async function fetchMerch(): Promise<MerchResult> {
  try {
    const res = await fetch(SHOP_URL, {
      headers: { 'user-agent': 'Mozilla/5.0 (skypark-dine merch)' },
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) throw new Error(`allthatshop ${res.status}`);
    const html = await res.text();
    const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (!m) throw new Error('no catalogue');
    const raw: unknown = JSON.parse(m[1])?.props?.pageProps?.products;
    if (!Array.isArray(raw)) throw new Error('no products');
    // The shop lists some products more than once; keep the first of each.
    const seen = new Set<string>();
    const items = raw.flatMap((p): MerchItem[] => {
      const id = str(p?.id), title = str(p?.title), slug = str(p?.slug);
      if (!id || !title || !slug || !/^[a-z0-9-]+$/i.test(slug) || seen.has(id)) return [];
      seen.add(id);
      return [{
        id,
        title,
        price: str(p.priceInr ?? p.price, 20) ?? '',
        image: https(p.image_url) ?? https(p.gallery?.[0]),
        family: str(p.family, 30),
        inStock: p.inStock !== false && p.purchasable !== false,
        url: `${SHOP_URL}/product/${slug}`,
        slug,
        brand: str(p.brand, 40),
        description: str(p.description, 2000),
        images: [...new Set([p.image_url, p.secondary_image_url, ...(Array.isArray(p.gallery) ? p.gallery : [])].map(https).filter((u): u is string => !!u))].slice(0, 12),
        video: https(p.galleryVideoUrl),
        colors: (Array.isArray(p.availableColors) ? p.availableColors : []).flatMap((c: { name?: unknown; hex?: unknown; imageUrl?: unknown }) => {
          const name = str(c?.name, 30);
          const hex = str(c?.hex, 9);
          return name ? [{ name, hex: hex && /^#[0-9a-f]{3,8}$/i.test(hex) ? hex : null, image: https(c.imageUrl) }] : [];
        }).slice(0, 20),
        sizes: (Array.isArray(p.availableSizes) ? p.availableSizes : []).map((z: unknown) => str(typeof z === 'object' && z ? (z as { name?: unknown }).name : z, 20)).filter((z: string | null): z is string => !!z).slice(0, 20),
      }];
    });
    // In-stock first; otherwise keep the shop's own order.
    items.sort((a, b) => Number(b.inStock) - Number(a.inStock));
    return { items, live: items.length > 0 };
  } catch {
    return { items: [], live: false };
  }
}

export async function findMerch(slug: string): Promise<MerchItem | undefined> {
  return (await getMerch()).items.find(i => i.slug === slug);
}
