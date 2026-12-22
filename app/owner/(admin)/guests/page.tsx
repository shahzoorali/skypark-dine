import type { Metadata } from 'next';
import Link from 'next/link';
import { requireOwner } from '@/lib/owner/auth';
import { FILTERS, guestList, type GuestFilter } from '@/lib/owner/guests';
import { day, plural, rupees } from '@/lib/owner/format';
import { Empty, Page, Pill, SearchForm, Segments } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'Guests — Skypark admin', robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ q?: string; f?: string }> };
const COLS = { '--cols': 'minmax(0, 1.6fr) 150px 80px 110px 110px 90px' } as React.CSSProperties;

export default async function GuestsPage({ searchParams }: Props) {
  await requireOwner('manager');
  const sp = await searchParams;
  const q = (sp.q ?? '').trim().slice(0, 80);
  const filter: GuestFilter = sp.f && Object.hasOwn(FILTERS, sp.f) ? (sp.f as GuestFilter) : 'all';
  const { rows, counts } = await guestList(q, filter);
  const href = (f: GuestFilter) => `/owner/guests?${new URLSearchParams({ ...(q ? { q } : {}), ...(f !== 'all' ? { f } : {}) })}`;
  return (
    <Page title="Guests" sub="Everyone who has opened the menu and agreed to be remembered. Opening a guest is recorded in the activity log.">
      <div className="a-tools">
        <SearchForm action="/owner/guests" q={q} placeholder="Name, email or full phone number" keep={{ f: filter === 'all' ? undefined : filter }} />
        <Segments label="Show" items={(Object.keys(FILTERS) as GuestFilter[]).map(f => ({ href: href(f), label: FILTERS[f], on: f === filter, count: counts[f] }))} />
      </div>
      {rows.length ? (
        <div className="a-table" style={COLS}>
          <div className="a-table__head" aria-hidden="true"><span>Guest</span><span>Loyalty</span><span className="a-num">Visits</span><span className="a-num">Orders</span><span className="a-num">Spent</span><span className="a-num">Last seen</span></div>
          {rows.slice(0, 200).map(r => (
            <Link key={r.id} className="a-tr" href={`/owner/guests/${encodeURIComponent(r.id)}`} prefetch={false}>
              <span><b>{r.name}</b><span className="a-item__sub">{r.email ?? 'Not signed in'}</span></span>
              <span className={r.card ? undefined : 'a-wide'}>{r.card ? <Pill tone="ok">Card</Pill> : r.signedIn && !r.complete ? <span className="a-dim">Profile unfinished</span> : <span className="a-dim">—</span>}</span>
              <span className="a-num a-wide">{r.visits}</span>
              <span className="a-num a-wide">{r.orders || <span className="a-dim">—</span>}</span>
              <span className="a-num a-wide">{r.spend ? rupees(r.spend) : <span className="a-dim">—</span>}</span>
              <span className="a-num a-wide a-dim">{day(r.lastSeen)}</span>
              <span className="a-line a-phone">{plural(r.visits, 'visit')}, last {day(r.lastSeen)}{r.orders ? `, ${rupees(r.spend)} spent` : ''}</span>
            </Link>
          ))}
        </div>
      ) : <Empty title="No guests match">{q ? 'Phone numbers match only when typed in full.' : undefined}</Empty>}
      {rows.length > 200 ? <p className="a-note">Showing the 200 most recent of {rows.length}. Search to find others.</p> : null}
    </Page>
  );
}
