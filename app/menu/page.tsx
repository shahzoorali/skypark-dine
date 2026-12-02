import Link from 'next/link';
import { getMenu } from '@/lib/petpooja';
import { MenuHeader } from '@/components/MenuHeader';
import { MenuSections } from '@/components/MenuSections';
import { AiWaiter } from '@/components/AiWaiter';
import { waiterDishes } from '@/lib/waiter';
import { withQuery } from '@/lib/categories';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Full menu — SKYPARK CAFE' };

/** Every section on one scrolling page, with search and the veg filter. */
export default async function FullMenuPage({
  searchParams,
}: {
  searchParams: Promise<{ table?: string; ar?: string; q?: string }>;
}) {
  const { table, ar, q } = await searchParams;
  const menu = await getMenu({ tableNo: table });

  return (
    <main className="app">
      <MenuHeader tableNo={table} />
      <div className="subbar">
        <Link href={withQuery('/', { table, ar })} className="dish__back">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg>
          Home
        </Link>
        <h1 className="subbar__title">Full menu</h1>
      </div>
      <MenuSections
        categories={menu.categories}
        source={menu.source}
        arDemo={ar === 'demo'}
        tableNo={table}
        initialQuery={q}
      />
      <AiWaiter dishes={waiterDishes(menu)} table={table} />
      <p className="footnote">Prices in ₹ and exclusive of taxes. Ask our staff about allergens.</p>
    </main>
  );
}
