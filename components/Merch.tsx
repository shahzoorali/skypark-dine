'use client';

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
            <a className="merch__link" href={p.url} target="_blank" rel="noopener noreferrer">
              <span className="merch__media">
                {p.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
                ) : null}
                {!p.inStock ? <span className="merch__badge">Sold out</span> : null}
              </span>
              <span className="merch__title">{p.title}</span>
              <span className="merch__price">{p.price}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
