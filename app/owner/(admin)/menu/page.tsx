import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { requireOwner } from '@/lib/owner/auth';
import { getMenu } from '@/lib/petpooja';
import { diffCount, diffSnaps, readReviewed, snapOf } from '@/lib/menuSnapshot';
import { menuGaps } from '@/lib/owner/menu';
import { person, plural, rupees, when } from '@/lib/owner/format';
import { MenuActions } from '@/components/admin/actions';
import { Card, Figures, Notice, Page } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'Menu — Skypark admin', robots: { index: false, follow: false } };

function Gap({ title, hint, rows }: { title: string; hint: string; rows: { id: string; name: string; slug: string; section: string }[] }) {
  if (!rows.length) return null;
  return (
    <details>
      <summary><b>{rows.length}</b> {title}</summary>
      <p className="a-note">{hint}</p>
      <ul className="a-pairs">{rows.map(r => <li key={r.id}><Link className="a-link" href={`/dish/${r.slug}`} prefetch={false} target="_blank">{r.name}</Link><span className="a-dim">{r.section}</span></li>)}</ul>
    </details>
  );
}

function Change({ title, note, rows }: { title: string; note?: string; rows: { id: string; left: ReactNode; right?: ReactNode }[] }) {
  if (!rows.length) return null;
  return <><h3>{title}</h3>{note ? <p className="a-note" style={{ marginBottom: 6 }}>{note}</p> : null}<ul className="a-pairs">{rows.map(r => <li key={r.id}><span>{r.left}</span><span className="a-dim">{r.right}</span></li>)}</ul></>;
}

export default async function MenuPage() {
  await requireOwner('manager');
  let menu;
  let error: string | undefined;
  try { menu = await getMenu(); } catch (e) { error = (e as Error).message; }
  const reviewed = await readReviewed();
  const now = menu ? snapOf(menu) : undefined;
  const diff = reviewed && now ? diffSnaps(reviewed, now) : undefined;
  const count = diff ? diffCount(diff) : 0;
  const gaps = menu ? menuGaps(menu) : undefined;
  const items = menu?.categories.flatMap(c => c.items.map(i => ({ ...i, section: c.name }))) ?? [];
  const soldOut = items.filter(i => !i.inStock);
  const place = (x: { section: string; price: number }) => `${x.section}, ${rupees(x.price)}`;

  return (
    <Page title="Menu" sub="Change dishes, prices and stock in PetPooja, then fetch here. Guests see changes only after you fetch." actions={<MenuActions canReview={!!menu && (!reviewed || count > 0)} changes={count} />}>
      {error ? <Notice tone="bad">There is no saved menu and PetPooja didn’t answer: {error}</Notice> : null}
      {menu && menu.source !== 'petpooja' ? <Notice tone="warn">Guests see the sample menu, because this server isn’t connected to PetPooja.</Notice> : null}
      <Figures label="Menu" items={[
        { name: 'Dishes', value: items.length, note: `in ${plural(menu?.categories.length ?? 0, 'section')}` },
        { name: 'Sold out', value: soldOut.length },
        { name: 'New changes', value: diff ? count : '—', note: reviewed ? `since ${when(reviewed.at)}` : 'not tracked yet' },
        { name: 'Last fetched', value: menu ? when(menu.fetchedAt).split(',')[0] : '—', note: menu ? when(menu.fetchedAt).split(',')[1] : undefined },
      ]} />
      <div className="a-cols">
        <Card title="What changed" side={reviewed ? `reviewed by ${person(reviewed.by)}` : undefined}>
          {!reviewed ? <p className="a-dim">Press Mark as reviewed once. From then on, changes from PetPooja are listed here.</p>
            : !diff ? <p className="a-dim">The menu can’t be read right now.</p>
            : !count ? <p className="a-dim">Nothing since {when(reviewed.at)}.</p>
            : (
              <>
                <Change title="New" rows={diff.added.map(x => ({ id: x.id, left: x.name, right: place(x) }))} />
                <Change title="Gone" note="Switched off or deleted in PetPooja. Guests can’t order these." rows={diff.removed.map(x => ({ id: x.id, left: x.name, right: place(x) }))} />
                <Change title="Price" rows={diff.price.map(x => ({ id: x.id, left: x.name, right: `${rupees(x.from)} → ${rupees(x.to)}` }))} />
                <Change title="Veg or non-veg" note="Check these with the kitchen." rows={diff.diet.map(x => ({ id: x.id, left: x.name, right: `${x.from} → ${x.to}` }))} />
                <Change title="Renamed" note="A new name changes the dish’s page address and photo." rows={diff.renamed.map(x => ({ id: x.id, left: `${x.from} → ${x.to}` }))} />
                <Change title="Moved" rows={diff.moved.map(x => ({ id: x.id, left: x.name, right: `${x.from} → ${x.to}` }))} />
                <Change title="Description" rows={diff.described.map(x => ({ id: x.id, left: x.name }))} />
              </>
            )}
          {diff?.timed ? <p className="a-note">{plural(diff.timed, 'dish', 'dishes')} in time-limited sections came or went with the hour. Not counted.</p> : null}
        </Card>
        <div className="a-stack">
          {soldOut.length ? <Card title="Sold out">{<ul className="a-pairs">{soldOut.map(x => <li key={x.id}><span>{x.name}</span><span className="a-dim">{x.section}</span></li>)}</ul>}</Card> : null}
          {gaps ? (
            <Card title="Dish pages to finish">
              <Gap title="without any photo" hint="Add public/menu/<slug>.jpg. npm run shotlist lists them." rows={gaps.noPhoto} />
              <Gap title="without a Skypark photo" hint="These show PetPooja’s delivery image, or nothing." rows={gaps.noOwnPhoto} />
              <Gap title="without a description" hint="Add one in PetPooja, or a longer story in content/dishes.ts." rows={gaps.noDescription} />
              <Gap title="without ingredients" hint="Add them in content/ingredients.ts, or the chef’s list in content/dishes.ts." rows={gaps.noIngredients} />
              <Gap title="with allergens the kitchen hasn’t confirmed" hint="Guests see an estimate, labelled as one. Once the chef checks a recipe, add its allergens in content/dishes.ts." rows={gaps.unconfirmedAllergens} />
            </Card>
          ) : null}
        </div>
      </div>
    </Page>
  );
}
