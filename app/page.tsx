import Link from 'next/link';
import { getMenu } from '@/lib/petpooja';
import { MenuHeader } from '@/components/MenuHeader';
import { AiWaiter } from '@/components/AiWaiter';
import { AccountBar, ConsentNotice, ForYou, PrivacyControl } from '@/components/Guest';
import { InstagramIcon } from '@/components/InstagramIcon';
import { LegalLinks } from '@/components/LegalPage';
import { LoyaltyTeaser } from '@/components/Loyalty';
import { waiterDishes } from '@/lib/waiter';
import { categoryTiles, withQuery } from '@/lib/categories';
import { CategoryIcon } from '@/components/CategoryIcons';
import { OwnlyLink } from '@/components/OwnlyLink';
import { ReelsSection } from '@/components/Reels';
import { ShoutoutWall } from '@/components/ShoutoutWall';
import { PastOrdersLink } from '@/components/PastOrders';
import { RadioBanner } from '@/components/Radio';
import { EventsSection } from '@/components/EventsSection';
import { MerchSection } from '@/components/MerchSection';
import { Suspense } from 'react';
import { HomeSearch, type SearchDish } from '@/components/HomeSearch';
import { itemPhoto, slugify } from '@/lib/photos';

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
  const searchDishes: SearchDish[] = menu.categories.flatMap(category =>
    category.items.map(item => ({
      name: item.name,
      slug: slugify(item.name),
      section: category.name,
      description: item.description,
      price: item.price,
      fromPrice: item.fromPrice,
      diet: item.diet,
      photo: itemPhoto(item, menu.source) ?? undefined,
      inStock: item.inStock,
    })),
  );

  return (
    <main className="app home">
      <MenuHeader tableNo={table} />

      <RadioBanner />

      <HomeSearch dishes={searchDishes} table={table} />
      {table ? null : <OwnlyLink />}

      <ConsentNotice />
      <AccountBar />
      <ForYou table={table} />
      <LoyaltyTeaser />
      <PastOrdersLink />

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
                  {tile.available ? `${tile.available} ${tile.available === 1 ? 'dish' : 'dishes'}` : 'Sold out today'}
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
      <Suspense fallback={null}>
        <ReelsSection />
      </Suspense>
      <Suspense fallback={null}>
        <MerchSection />
      </Suspense>
      <ShoutoutWall table={table} />

      <AiWaiter dishes={waiterDishes(menu)} table={table} />

      <p className="footnote">
        Prices in ₹ and exclusive of taxes. Ask our staff about allergens.
        {menu.source === 'mock' ? ' · Sample data — not live' : null}
        <br />
        <PrivacyControl />
        <br />
        <a className="foot-social" href="https://www.instagram.com/skyparkcafe/" target="_blank" rel="noopener noreferrer"><InstagramIcon /> @skyparkcafe</a>
        <br />
        <LegalLinks className="privacy-footer-link" />
      </p>
    </main>
  );
}
