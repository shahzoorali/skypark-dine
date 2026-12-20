import Link from 'next/link';
import { CatNavScroll } from '@/components/CatNavScroll';
import { CategoryIcon } from '@/components/CategoryIcons';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getMenu } from '@/lib/petpooja';
import { MenuHeader } from '@/components/MenuHeader';
import { MenuSections } from '@/components/MenuSections';
import { AiWaiter } from '@/components/AiWaiter';
import { waiterDishes } from '@/lib/waiter';
import { categorySlug, findCategory, withQuery } from '@/lib/categories';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ table?: string; ar?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const menu = await getMenu().catch(() => undefined);
  const found = menu ? findCategory(menu, category) : undefined;
  return { title: found ? `${found.name} — SKYPARK CAFE` : 'Menu — SKYPARK CAFE' };
}

/** One section, with pills to hop to the others without going home. */
export default async function CategoryPage({ params, searchParams }: Props) {
  const { category: slug } = await params;
  const { table, ar } = await searchParams;
  const menu = await getMenu({ tableNo: table });
  const category = findCategory(menu, slug);
  if (!category) notFound();
  const keep = { table, ar };

  return (
    <main className="app">
      <MenuHeader tableNo={table} />
      <div className="subbar">
        <Link href={withQuery('/', keep)} className="dish__back">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg>
          Home
        </Link>
      </div>

      <MenuSections
        categories={[category]}
        source={menu.source}
        arDemo={ar === 'demo'}
        tableNo={table}
        hideNav
        nav={
          <nav className="catnav catnav--links" aria-label="Menu sections">
            <CatNavScroll>
              {menu.categories.map(other => (
                <Link
                  key={other.id}
                  href={withQuery(`/menu/${categorySlug(other)}`, keep)}
                  className="pill"
                  aria-current={other.id === category.id ? 'page' : undefined}
                  scroll={false}
                >
                  <CategoryIcon name={other.name} size={24} />
                  {other.name}
                </Link>
              ))}
            </CatNavScroll>
          </nav>
        }
      />

      <AiWaiter dishes={waiterDishes(menu)} table={table} />
      <p className="footnote">Prices in ₹ and exclusive of taxes. Ask our staff about allergens.</p>
    </main>
  );
}
