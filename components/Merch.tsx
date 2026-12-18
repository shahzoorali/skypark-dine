'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { MerchItem } from '@/lib/merch';

const SHOP = 'https://allthatshop.in';

/** Every product from allthatshop.in, with a category filter. */
export function MerchRail({ items }: { items: MerchItem[] }) {
  const families = useMemo(
    () => [...new Set(items.map(i => i.family).filter((f): f is string => !!f))].sort(),
    [items],
  );
  const [family, setFamily] = useState<string | null>(null);
  const shown = family ? items.filter(i => i.family === family) : items;

  return (
    <section className="home__section" aria-labelledby="merch-title">
      <div className="home__section-head">
        <h2 id="merch-title" className="home__h2">Merchandise</h2>
        <span className="community__tag">
          <a href={SHOP} target="_blank" rel="noopener noreferrer" aria-label="Shop at All That (allthatshop.in)">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="merch__logo" src="/brand/allthat.svg" alt="All That" height={28} width={39} />
          </a>
        </span>
      </div>
      {families.length > 1 ? (
        <div className="merch__filters" role="group" aria-label="Filter merchandise">
          <button type="button" aria-pressed={!family} onClick={() => setFamily(null)}>All · {items.length}</button>
          {families.map(f => (
            <button key={f} type="button" aria-pressed={family === f} onClick={() => setFamily(f)}>{f}</button>
          ))}
        </div>
      ) : null}
      <ul className="rail" key={family ?? 'all'}>
        {shown.map(p => (
          <li key={p.id} className="merch">
            <Link className="merch__link" href={`/merch/${p.slug}`}>
              <span className="merch__media">
                {p.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
                ) : null}
                {!p.inStock ? <span className="merch__badge">Sold out</span> : null}
              </span>
              <span className="merch__title">{p.title}</span>
              <span className="merch__price">{p.price}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Product photos and video, swipeable; colour dots jump to that colour's photo. */
export function MerchGallery({ item }: { item: MerchItem }) {
  const media = [...item.images.map(src => ({ kind: 'img' as const, src })), ...(item.video ? [{ kind: 'video' as const, src: item.video }] : [])];
  const extra = item.colors.map(c => c.image).filter((u): u is string => !!u && !item.images.includes(u));
  const all = [...media, ...extra.map(src => ({ kind: 'img' as const, src }))];
  const [i, setI] = useState(0);
  const cur = all[i];
  return (
    <div className="pgal">
      <div className="pgal__main">
        {cur?.kind === 'video' ? (
          <video key={cur.src} src={cur.src} autoPlay muted loop playsInline controls />
        ) : cur ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={cur.src} src={cur.src} alt={item.title} referrerPolicy="no-referrer" />
        ) : null}
        {!item.inStock ? <span className="merch__badge">Sold out</span> : null}
      </div>
      {all.length > 1 ? (
        <div className="pgal__thumbs" role="group" aria-label="Photos">
          {all.map((m, k) => (
            <button key={m.src} type="button" aria-pressed={k === i} onClick={() => setI(k)} aria-label={m.kind === 'video' ? 'Video' : `Photo ${k + 1}`}>
              {m.kind === 'video' ? <span className="pgal__play">▶</span> : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.src} alt="" loading="lazy" referrerPolicy="no-referrer" />
              )}
            </button>
          ))}
        </div>
      ) : null}
      {item.colors.length ? (
        <div className="pcolors" role="group" aria-label="Colours">
          {item.colors.map(c => (
            <button
              key={c.name}
              type="button"
              title={c.name}
              aria-label={c.name}
              aria-pressed={!!c.image && cur?.src === c.image}
              style={{ background: c.hex ?? '#888' }}
              onClick={() => { const k = all.findIndex(m => m.src === c.image); if (k >= 0) setI(k); }}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
