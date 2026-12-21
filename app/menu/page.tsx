import { Breadcrumbs } from '@/components/Breadcrumbs';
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
        <Breadcrumbs trail={[{ label: 'Home', href: withQuery('/', { table, ar }) }, { label: 'Full menu' }]} />
      </div>
      <h1 className="sr-only">Full menu</h1>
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
