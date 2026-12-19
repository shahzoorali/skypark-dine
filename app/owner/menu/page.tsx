import type { Metadata } from 'next';
import Link from 'next/link';
import { requireOwner } from '@/lib/owner/auth';
import { getMenu } from '@/lib/petpooja';
import { diffCount, diffSnaps, readLastGood, readReviewed, snapOf } from '@/lib/menuSnapshot';
import { menuGaps } from '@/lib/owner/menu';
import { OwnerNav } from '@/components/OwnerNav';
import { MenuActions } from '@/components/OwnerMenu';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Menu — SKYPARK CAFE', robots: { index: false, follow: false } };

const when = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—');
const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

function Gap({ title, hint, rows }: { title: string; hint: string; rows: { id: string; name: string; slug: string; section: string }[] }) {
  return (
    <details className="omenu__gap">
      <summary><strong>{rows.length}</strong> {title}</summary>
      <p className="owner__fine">{hint}</p>
      {rows.length ? <ul className="owner__list">{rows.map(r => <li key={r.id}><span><Link href={`/dish/${r.slug}`} prefetch={false}>{r.name}</Link></span><span className="owner__muted">{r.section}</span></li>)}</ul> : null}
    </details>
  );
}

export default async function OwnerMenuPage() {
  const admin = await requireOwner('manager');
  let menu;
  let error: string | undefined;
  try { menu = await getMenu(); } catch (e) { error = (e as Error).message; }
  const [reviewed, backup] = await Promise.all([readReviewed(), readLastGood().catch(() => undefined)]);
  const now = menu ? snapOf(menu) : undefined;
  const diff = reviewed && now ? diffSnaps(reviewed, now) : undefined;
  const count = diff ? diffCount(diff) : 0;
  const gaps = menu ? menuGaps(menu) : undefined;
  const dishes = menu?.categories.reduce((n, c) => n + c.items.length, 0) ?? 0;

  return (
    <main className="app owner">
      <OwnerNav admin={admin} active="/owner/menu" />
      <header className="owner__head">
        <div>
          <h1 className="owner__title">Menu</h1>
          <p className="owner__sub">
            Guests see PetPooja&apos;s menu, refreshed every minute. Change dishes, prices and stock in PetPooja; this page shows what changed and what each dish page is missing.
          </p>
        </div>
      </header>

      <section className="owner__kpis" aria-label="Menu">
        <div className="kpi"><span className="kpi__value">{dishes}</span><span className="kpi__label">Dishes</span></div>
        <div className="kpi"><span className="kpi__value">{menu?.categories.length ?? 0}</span><span className="kpi__label">Sections</span></div>
        <div className="kpi"><span className="kpi__value">{diff ? count : '—'}</span><span className="kpi__label">Changes since review</span></div>
        <div className="kpi"><span className="kpi__value">{gaps ? gaps.noPhoto.length : '—'}</span><span className="kpi__label">Without a photo</span></div>
      </section>

      <section className="owner__card">
        <h2 className="owner__h2">PetPooja</h2>
        {error ? <p className="order__error">PetPooja didn&apos;t answer: {error}</p> : null}
        {menu?.fromBackup ? <p className="order__error">⚠️ PetPooja isn&apos;t answering. Guests are seeing the saved copy from {when(menu.fetchedAt)}.</p> : null}
        {menu && menu.source !== 'petpooja' ? <p className="order__error">This server uses the sample menu (MENU_SOURCE is not petpooja).</p> : null}
        <dl className="oguest__dl">
          <dt>Fetched</dt><dd>{when(menu?.fetchedAt)}</dd>
          <dt>Backup copy</dt><dd>{backup ? `${when(backup.fetchedAt)} — served automatically if PetPooja is down` : 'none yet (saved after the next fetch)'}</dd>
          <dt>Last reviewed</dt><dd>{reviewed ? `${when(reviewed.at)} by ${reviewed.by}` : 'never'}</dd>
        </dl>
        <div style={{ marginTop: 12 }}><MenuActions canReview={!!menu} changes={count} /></div>
      </section>

      <section className="owner__card">
        <h2 className="owner__h2">Changes since last review <span className="owner__count">{diff ? count : ''}</span></h2>
        {!reviewed ? <p className="owner__fine">Press <strong>Mark all as reviewed</strong> once to start tracking changes from now on.</p>
          : !diff ? null
          : !count ? <p className="owner__fine">No changes since {when(reviewed.at)}.</p>
          : (
            <div className="omenu__diff">
              {diff.added.length ? <><h3 className="owner__h3">New dishes</h3><ul className="owner__list">{diff.added.map(x => <li key={x.id}><span>🆕 {x.name}</span><span className="owner__muted">{x.section} · {rupees(x.price)}</span></li>)}</ul></> : null}
              {diff.removed.length ? <><h3 className="owner__h3">Gone from PetPooja</h3><p className="owner__fine">Switched off, sold out or deleted in PetPooja. Guests can&apos;t order these.</p><ul className="owner__list">{diff.removed.map(x => <li key={x.id}><span>➖ {x.name}</span><span className="owner__muted">{x.section} · {rupees(x.price)}</span></li>)}</ul></> : null}
              {diff.price.length ? <><h3 className="owner__h3">Price changes</h3><ul className="owner__list">{diff.price.map(x => <li key={x.id}><span>{x.name}</span><span className={x.to > x.from ? 'omenu__up' : 'omenu__down'}>{rupees(x.from)} → {rupees(x.to)}</span></li>)}</ul></> : null}
              {diff.renamed.length ? <><h3 className="owner__h3">Renamed</h3><p className="owner__fine">A rename changes the dish&apos;s page address and photo name.</p><ul className="owner__list">{diff.renamed.map(x => <li key={x.id}><span>{x.from} → {x.to}</span></li>)}</ul></> : null}
              {diff.moved.length ? <><h3 className="owner__h3">Moved section</h3><ul className="owner__list">{diff.moved.map(x => <li key={x.id}><span>{x.name}</span><span className="owner__muted">{x.from} → {x.to}</span></li>)}</ul></> : null}
              {diff.diet.length ? <><h3 className="owner__h3">Veg / non-veg changed</h3><ul className="owner__list">{diff.diet.map(x => <li key={x.id}><span>⚠️ {x.name}</span><span className="owner__muted">{x.from} → {x.to}</span></li>)}</ul></> : null}
              {diff.timed ? <p className="owner__fine">{diff.timed} dish{diff.timed > 1 ? 'es' : ''} in time-limited sections (e.g. weekday lunch) came or went with the hour; not counted as changes.</p> : null}
              {diff.described.length ? <><h3 className="owner__h3">Description changed</h3><ul className="owner__list">{diff.described.map(x => <li key={x.id}><span>{x.name}</span></li>)}</ul></> : null}
            </div>
          )}
      </section>

      {gaps ? (
        <section className="owner__card">
          <h2 className="owner__h2">Dish pages: what&apos;s missing</h2>
          <Gap title="without any photo" hint="No Skypark photo and no PetPooja image. Add public/menu/<slug>.jpg (npm run shotlist lists them)." rows={gaps.noPhoto} />
          <Gap title="without a Skypark photo" hint="Showing PetPooja's delivery image or nothing." rows={gaps.noOwnPhoto} />
          <Gap title="without a description" hint="Add one in PetPooja, or a longer story in content/dishes.ts." rows={gaps.noDescription} />
          <Gap title="without ingredients" hint="Add typical ingredients in content/ingredients.ts, or the chef's list in content/dishes.ts." rows={gaps.noIngredients} />
          <Gap title="with allergens not confirmed by the kitchen" hint="These show an estimate labelled as such. Once the chef checks a recipe, add its allergens in content/dishes.ts." rows={gaps.unconfirmedAllergens} />
        </section>
      ) : null}
    </main>
  );
}
