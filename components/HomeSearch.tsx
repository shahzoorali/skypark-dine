'use client';

import Link from 'next/link';
import { useDeferredValue, useMemo, useState } from 'react';
import { FoodIcon } from '@/components/FoodIcons';

export type SearchDish = {
  name: string;
  slug: string;
  section: string;
  description?: string;
  price: number;
  fromPrice: boolean;
  diet: 'veg' | 'nonveg' | 'egg' | 'unknown';
  photo?: string;
  inStock: boolean;
};

const SHOW = 6;
const price = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 0 });

/** Homepage search: matching dishes appear under the box as the guest types. */
export function HomeSearch({ dishes, table }: { dishes: SearchDish[]; table?: string }) {
  const [query, setQuery] = useState('');
  // Keeps typing smooth on slow phones; the list catches up a beat later.
  const q = useDeferredValue(query).trim().toLowerCase();

  const matches = useMemo(() => {
    if (!q) return [];
    const words = q.split(/\s+/);
    return dishes
      .map(d => {
        const name = d.name.toLowerCase();
        const hay = `${name} ${d.section.toLowerCase()} ${d.description?.toLowerCase() ?? ''}`;
        if (!words.every(w => hay.includes(w))) return null;
        // Names that start with the query first, then name matches, then the rest.
        const score = name.startsWith(q) ? 0 : words.every(w => name.includes(w)) ? 1 : 2;
        return { d, score };
      })
      .filter((m): m is { d: SearchDish; score: number } => m !== null)
      .sort((a, b) => a.score - b.score || Number(b.d.inStock) - Number(a.d.inStock))
      .map(m => m.d);
  }, [dishes, q]);

  const withTable = (path: string) => `${path}${table ? `${path.includes('?') ? '&' : '?'}table=${encodeURIComponent(table)}` : ''}`;
  const allHref = withTable(`/menu?q=${encodeURIComponent(query.trim())}`);

  return (
    <form action="/menu" className="home__search" role="search">
      {table ? <input type="hidden" name="table" value={table} /> : null}
      <label className="search">
        <span className="sr-only">Search the menu</span>
        <FoodIcon name="search" size={22} />
        <input
          type="search"
          name="q"
          placeholder="Search dishes"
          enterKeyHint="search"
          autoComplete="off"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => { if (e.key === 'Escape') setQuery(''); }}
          aria-controls="home-search-results"
        />
      </label>

      <div id="home-search-results" aria-live="polite">
        {q ? (
          matches.length ? (
            <ul className="hsearch">
              {matches.slice(0, SHOW).map(d => (
                <li key={d.slug}>
                  <Link href={withTable(`/dish/${d.slug}`)} className={`hsearch__item${d.inStock ? '' : ' is-out'}`}>
                    <span className="hsearch__media">
                      {d.photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={d.photo} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} />
                      ) : null}
                    </span>
                    <span className="hsearch__text">
                      <span className="hsearch__name">
                        <span className={`diet diet--${d.diet}`} aria-hidden="true" /> {d.name}
                      </span>
                      <span className="hsearch__meta">{d.section}{d.inStock ? '' : ' · Sold out'}</span>
                    </span>
                    <span className="hsearch__price">{d.fromPrice ? 'from ' : ''}₹{price(d.price)}</span>
                  </Link>
                </li>
              ))}
              {matches.length > SHOW ? (
                <li><Link href={allHref} className="hsearch__all">See all {matches.length} matches →</Link></li>
              ) : null}
            </ul>
          ) : (
            <p className="hsearch__none">No dishes match “{query.trim()}”.</p>
          )
        ) : null}
      </div>
    </form>
  );
}
