import type { Metadata } from 'next';
import Link from 'next/link';
import { requireOwner } from '@/lib/owner/auth';
import { NOT_NOW, NOT_TRACKED, STATUS, memberList, type Status } from '@/lib/owner/members';
import { day, plural, rupees, type Tone } from '@/lib/owner/format';
import { ContactMember } from '@/components/admin/actions';
import { Card, Empty, Figures, Page, Pill, SearchForm, Segments } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'Members — Skypark admin', robots: { index: false, follow: false } };

const TONE: Record<Status, Tone> = { untracked: 'plain', none: 'plain', new: 'info', regular: 'ok', slipping: 'warn', lost: 'bad' };
const COLS = { '--cols': 'minmax(0, 1.4fr) 150px 70px minmax(0, 1.2fr) 100px 90px' } as React.CSSProperties;

export default async function MembersPage({ searchParams }: { searchParams: Promise<{ q?: string; s?: string }> }) {
  await requireOwner('manager');
  const sp = await searchParams;
  const q = (sp.q ?? '').trim().slice(0, 80);
  const status = sp.s && Object.hasOwn(STATUS, sp.s) ? (sp.s as Status) : undefined;
  const { rows, back, counts, contacted, returned } = await memberList(q);
  const href = (s?: Status) => `/owner/members?${new URLSearchParams({ ...(q ? { q } : {}), ...(s ? { s } : {}) })}`;
  const shown = rows.filter(r => !status || r.status === status);
  return (
    <Page title="Members" sub="Loyalty card holders. Visits count when they scan, order or pay in the app, once they agree to visit history. Test orders don’t count.">
      <Figures label="Members" items={[
        { name: 'Members', value: rows.length },
        { name: 'Regular', value: counts.regular ?? 0 },
        { name: 'Slipping', value: counts.slipping ?? 0 },
        { name: 'Came back', value: contacted ? `${returned} of ${contacted}` : '—', note: contacted ? 'within 30 days of a message' : 'No messages yet' },
      ]} />
      <Card title="Who to bring back" side={back.length ? plural(back.length, 'member') : undefined}>
        {back.length ? (
          <ul className="a-list">
            {back.slice(0, 50).map(r => (
              <li key={r.id}>
                <div className="a-item a-item--wrap">
                  <span>
                    <Link className="a-link" href={`/owner/guests/${encodeURIComponent(r.id)}`} prefetch={false}><b>{r.name}</b></Link>
                    <span className="a-item__sub">{r.reason!.why}{r.lastContact ? `. Messaged ${day(r.lastContact)}` : ''}</span>
                  </span>
                  <span className="a-item__end">
                    <ContactMember id={r.id} name={r.name} message={r.reason!.message} notNow={NOT_NOW[r.contact]} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="a-dim">Nobody right now. Members show here when they are late for their usual visit, have a birthday soon, or are close to a gift.</p>}
      </Card>
      <div className="a-tools">
        <SearchForm action="/owner/members" q={q} placeholder="Member’s name" keep={{ s: status }} />
        <Segments label="Show" items={[{ href: href(), label: 'All', on: !status, count: rows.length }, ...(Object.keys(STATUS) as Status[]).map(s => ({ href: href(s), label: STATUS[s], on: s === status, count: counts[s] ?? 0 }))]} />
      </div>
      {shown.length ? (
        <div className="a-table" style={COLS}>
          <div className="a-table__head" aria-hidden="true"><span>Member</span><span>Status</span><span className="a-num">Visits</span><span>Usual</span><span className="a-num">Avg. bill</span><span className="a-num">Last visit</span></div>
          {shown.slice(0, 200).map(({ id, name, know, status, insight: i }) => (
            <Link key={id} className="a-tr" href={`/owner/guests/${encodeURIComponent(id)}`} prefetch={false}>
              <span><b>{name}</b>{know === 'ask' || know === 'off' ? <span className="a-item__sub">{NOT_TRACKED[know]}</span> : null}</span>
              <span><Pill tone={TONE[status]}>{STATUS[status]}</Pill></span>
              <span className="a-num a-wide">{i.visits || <span className="a-dim">—</span>}</span>
              <span className="a-wide">{i.usual[0]?.name ?? <span className="a-dim">—</span>}</span>
              <span className="a-num a-wide">{i.avgBill ? rupees(i.avgBill) : <span className="a-dim">—</span>}</span>
              <span className="a-num a-wide a-dim">{i.lastVisit ? day(i.lastVisit) : '—'}</span>
              {i.visits ? <span className="a-line a-phone">{`${plural(i.visits, 'visit')}, last ${day(i.lastVisit!)}`}</span> : null}
            </Link>
          ))}
        </div>
      ) : <Empty title="No members here" />}
      {shown.length > 200 ? <p className="a-note">Showing 200 of {shown.length}. Search to find others.</p> : null}
    </Page>
  );
}
