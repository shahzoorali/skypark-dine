import Link from 'next/link';
import { getMenu } from '@/lib/petpooja';
import { MenuHeader } from '@/components/MenuHeader';
import { AiWaiter } from '@/components/AiWaiter';
import { ConsentNotice, ForYou, PrivacyControl } from '@/components/Guest';
import { LoyaltyTeaser } from '@/components/Loyalty';
import { heroPhoto } from '@/lib/photos';
import { waiterDishes } from '@/lib/waiter';
import { categoryTiles, withQuery } from '@/lib/categories';
import { FoodIcon } from '@/components/FoodIcons';
import { CategoryIcon } from '@/components/CategoryIcons';
import { ShortsRail, ShoutoutWall } from '@/components/Community';
import { EventsSection } from '@/components/EventsSection';
import { Suspense } from 'react';
import { ServicesTeaser } from '@/components/Services';

// The menu changes when the kitchen changes it; the adapter holds the cache.
export const dynamic = 'force-dynamic';

/**
 * Home: a short welcome, then straight into the menu by section. The full
 * scrolling menu lives at /menu for guests who want to browse everything.
 */
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ table?: string; ar?: string }>;
}) {
  const { table, ar } = await searchParams;
  const menu = await getMenu({ tableNo: table });
  const tiles = categoryTiles(menu);
  const keep = { table, ar };

  return (
    <main className="app home">
      <MenuHeader tableNo={table} />

      <section className="home__hero">
        <div
          className="home__hero-media"
          style={heroPhoto ? { backgroundImage: `url(${heroPhoto})` } : undefined}
        />
        <p className="home__eyebrow">Banjara Hills · Hyderabad</p>
        <h1 className="home__title">What are you in the mood for?</h1>
      </section>

      <form action="/menu" className="home__search">
        {table ? <input type="hidden" name="table" value={table} /> : null}
        <label className="search">
          <span className="sr-only">Search the menu</span>
          <FoodIcon name="search" size={22} />
          <input type="search" name="q" placeholder="Search dishes" enterKeyHint="search" />
        </label>
      </form>

      <ConsentNotice />
      <ForYou table={table} />
      <LoyaltyTeaser />

      <section className="home__section" aria-labelledby="sections-title">
        <div className="home__section-head">
          <h2 id="sections-title" className="home__h2">Menu</h2>
          <Link href={withQuery('/menu', keep)} className="home__all">See full menu</Link>
        </div>
        <ul className="tiles">
          {tiles.map(tile => (
            <li key={tile.slug}>
              <Link
                href={withQuery(`/menu/${tile.slug}`, keep)}
                className={`tile${tile.available ? '' : ' tile--out'}`}
              >
                <span className="tile__media">
                  <CategoryIcon name={tile.name} size={58} className="tile__icon" />
                </span>
                <span className="tile__name">{tile.name}</span>
                <span className="tile__meta">
                  {tile.available ? `${tile.available} dishes` : 'Sold out today'}
                  {tile.timings ? ` · ${tile.timings}` : ''}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <Suspense fallback={null}>
        <EventsSection />
      </Suspense>
      <ShortsRail />
      <ShoutoutWall />

      <ServicesTeaser />

      <AiWaiter dishes={waiterDishes(menu)} table={table} />

      <p className="footnote">
        Prices in ₹ and exclusive of taxes. Ask our staff about allergens.
        {menu.source === 'mock' ? ' · Sample data — not live' : null}
        <br />
        <PrivacyControl />
      </p>
    </main>
  );
}
