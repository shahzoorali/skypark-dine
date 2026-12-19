import type { Metadata } from 'next';
import Link from 'next/link';
import { requireOwner } from '@/lib/owner/auth';
import { FILTERS, guestList, type GuestFilter } from '@/lib/owner/guests';
import { OwnerNav } from '@/components/OwnerNav';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Guests — SKYPARK CAFE', robots: { index: false, follow: false } };

const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' });
const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

type Props = { searchParams: Promise<{ q?: string; f?: string }> };

export default async function OwnerGuestsPage({ searchParams }: Props) {
  const admin = await requireOwner('manager');
  const sp = await searchParams;
  const q = (sp.q ?? '').slice(0, 80);
  const filter: GuestFilter = sp.f && sp.f in FILTERS ? (sp.f as GuestFilter) : 'all';
  const { rows, counts } = await guestList(q, filter);
  const href = (f: GuestFilter) => `/owner/guests?${new URLSearchParams({ ...(q ? { q } : {}), ...(f !== 'all' ? { f } : {}) })}`;

  return (
    <main className="app owner">
      <OwnerNav admin={admin} active="/owner/guests" />
      <section className="owner__kpis" aria-label="Guests">
        <div className="kpi"><span className="kpi__value">{counts.all}</span><span className="kpi__label">Guest profiles</span></div>
        <div className="kpi"><span className="kpi__value">{counts.signedin}</span><span className="kpi__label">Signed in</span></div>
        <div className="kpi"><span className="kpi__value">{counts.card}</span><span className="kpi__label">Loyalty cards</span></div>
        <div className="kpi"><span className="kpi__value">{counts.complete}</span><span className="kpi__label">Profiles done</span></div>
      </section>

      <section className="owner__card">
        <form className="oadmin__add" action="/owner/guests">
          <input name="q" defaultValue={q} placeholder="Search name, email or full phone number" aria-label="Search guests" />
          {filter !== 'all' ? <input type="hidden" name="f" value={filter} /> : null}
          <button className="owner__btn owner__btn--ok">Search</button>
        </form>
        <nav className="ochat__filters" style={{ marginTop: 12 }}>
          {(Object.keys(FILTERS) as GuestFilter[]).map(f => (
            <Link key={f} href={href(f)} className={`chat__chip${f === filter ? ' chat__chip--yes' : ''}`}>
              {FILTERS[f]} <span className="owner__muted">{counts[f]}</span>
            </Link>
          ))}
        </nav>
        {rows.length ? (
          <ul className="ochat__list">
            {rows.slice(0, 200).map(r => (
              <li key={r.id}>
                <Link href={`/owner/guests/${r.id}`} prefetch={false} className="ochat__item">
                  <span className="ochat__q">
                    {r.name}{r.card ? ' 🎟️' : ''}{r.memory ? ' 🧠' : ''}
                  </span>
                  <span className="owner__muted">
                    {r.email ? `${r.email} · ` : r.signedIn ? '' : 'not signed in · '}
                    {r.visits} visit{r.visits === 1 ? '' : 's'} · first {day(r.firstSeen)} · last {day(r.lastSeen)}
                    {r.orders ? ` · ${r.orders} order${r.orders > 1 ? 's' : ''}, ${rupees(r.spend)}` : ''}
                    {r.signedIn && !r.complete ? ' · profile not finished' : ''}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="owner__fine">No guests match.</p>}
        {rows.length > 200 ? <p className="owner__fine">Showing the 200 most recent of {rows.length}. Search to narrow down.</p> : null}
      </section>
    </main>
  );
}
