'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Menu, MenuCategory } from '@/lib/menu';
import { CategoryNav } from './CategoryNav';
import { MenuItemCard } from './MenuItemCard';
import { FoodIcon } from '@/components/FoodIcons';

export function MenuSections({
  categories,
  searchIn = categories,
  source,
  arDemo,
  tableNo,
  initialQuery,
  hideNav = false,
  nav,
}: {
  categories: MenuCategory[];
  /** What a search covers; a section page passes the whole menu. This page's sections come first. */
  searchIn?: MenuCategory[];
  source: Menu['source'];
  arDemo: boolean;
  tableNo?: string;
  initialQuery?: string;
  /** Category pages bring their own section links. */
  hideNav?: boolean;
  /** Rendered where the section chips go (category pages pass their link chips). */
  nav?: ReactNode;
}) {
  const [query, setQuery] = useState(initialQuery ?? '');
  const [vegOnly, setVegOnly] = useState(false);
  const sectionRefs = useRef(new Map<string, HTMLElement>());


  const q = query.trim().toLowerCase();
  const visibleCategories = useMemo(
    () =>
      (q ? [...categories, ...searchIn.filter(c => !categories.some(own => own.id === c.id))] : categories)
        .map(category => ({
          ...category,
          items: category.items
            .filter(
            item =>
              (!vegOnly || item.diet === 'veg') &&
              (!q ||
                item.name.toLowerCase().includes(q) ||
                item.description?.toLowerCase().includes(q)),
          ),
        }))
        .filter(category => category.items.length > 0),
    [categories, searchIn, q, vegOnly],
  );

  const [activeId, setActiveId] = useState(categories[0]?.id ?? '');
  const filtering = Boolean(q) || vegOnly;

  // Scroll-spy: the pill follows the guest's scroll rather than only the
  // other way round.
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        const visible = entries
          .filter(entry => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible?.target.id) setActiveId(visible.target.id);
      },
      // Top band only, so the "current" section is the one under the nav.
      { rootMargin: '-185px 0px -65% 0px', threshold: 0 },
    );

    for (const element of sectionRefs.current.values()) observer.observe(element);
    return () => observer.disconnect();
  }, [visibleCategories]);

  function scrollTo(id: string) {
    setActiveId(id);
    sectionRefs.current.get(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <>
      <div className="filters">
        <label className="search">
          <span className="sr-only">Search the menu</span>
          <FoodIcon name="search" size={22} />
          <input
            type="search"
            placeholder="Search dishes"
            value={query}
            onChange={event => setQuery(event.target.value)}
            enterKeyHint="search"
          />
        </label>
        <button
          type="button"
          className="vegtoggle"
          aria-pressed={vegOnly}
          onClick={() => setVegOnly(value => !value)}
        >
          <span className="diet diet--veg" aria-hidden="true" />
          Veg only
        </button>
      </div>

      {nav}
      {hideNav ? null : (
        <CategoryNav
          categories={visibleCategories}
          activeId={
            visibleCategories.some(category => category.id === activeId)
              ? activeId
              : visibleCategories[0]?.id ?? ''
          }
          onSelect={scrollTo}
        />
      )}

      {filtering && visibleCategories.length === 0 ? (
        <div className="empty">
          <p>No dishes match{q ? ` “${query.trim()}”` : ''}.</p>
          <button
            type="button"
            className="empty__reset"
            onClick={() => { setQuery(''); setVegOnly(false); }}
          >
            Clear filters
          </button>
        </div>
      ) : null}

      {visibleCategories.map(category => (
        <section
          key={category.id}
          id={category.id}
          className="section"
          ref={element => {
            if (element) sectionRefs.current.set(category.id, element);
            else sectionRefs.current.delete(category.id);
          }}
        >
          <div className="section__head">
            <h2 className="section__label">{category.name}</h2>
            {category.timings ? (
              <span className="section__timing">{category.timings}</span>
            ) : null}
          </div>

          <div className="grid">
            {category.items.map(item => (
              <MenuItemCard key={item.id} item={item} source={source} arDemo={arDemo} tableNo={tableNo} section={category.name} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
