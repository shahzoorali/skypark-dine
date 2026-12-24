import type { Metadata } from 'next';
import Link from 'next/link';
import { requireOwner } from '@/lib/owner/auth';
import { liveTables, type LiveTable } from '@/lib/owner/stats';
import { KOT_STATUS, KOT_TONE, TABLE_STATUS, TABLE_TONE, clock, nowIso, plural, rupees, since, type Tone } from '@/lib/owner/format';
import { loadGeoLock, staffCode } from '@/lib/geoLock';
import { AutoRefresh } from '@/components/admin/client';
import { ClearTable } from '@/components/admin/actions';
import { Empty, Page, Pill } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'Live tables — Skypark admin', robots: { index: false, follow: false } };

function state(t: LiveTable): { tone: Tone; text: string } {
  if (t.stale) return { tone: 'plain', text: `Quiet for ${since(t.rounds.at(-1)?.createdAt ?? t.openedAt)}` };
  if (t.problems && t.status === 'open') return { tone: 'bad', text: 'Kitchen problem' };
  if (t.waiting && t.status === 'open') return { tone: 'warn', text: `${t.waiting} waiting for till` };
  return { tone: TABLE_TONE[t.status], text: t.status === 'billed' ? 'Bill not paid' : TABLE_STATUS[t.status] };
}

function warning(t: LiveTable) {
  const owed = (t.billTotal ?? t.ordered) - t.paid;
  return [
    t.waiting ? `${plural(t.waiting, 'round')} still waiting for the till.` : '',
    owed >= 1 ? `${rupees(owed)} is not paid in the app.` : '',
    'Clear it only after the table is closed on the till. This doesn’t change PetPooja.',
  ].filter(Boolean).join(' ');
}

export default async function LivePage() {
  const admin = await requireOwner('staff');
  const [tables, geo] = await Promise.all([liveTables(), loadGeoLock()]);
  const now = nowIso();
  return (
    <Page title="Live tables" sub={`${plural(tables.length, 'table')} open, updated ${clock(now, true)}`} actions={<Link className="a-btn" href="/owner/shoutouts">Shoutouts</Link>}>
      <AutoRefresh seconds={10} at={now} />
      {geo.on ? (
        <div className="a-card a-code"><span>Today’s staff code</span><strong>{staffCode(geo)}</strong><span className="a-note">Give it to seated guests whose phone can’t show it’s at the cafe.</span></div>
      ) : null}
      {tables.length ? (
        <ul className="a-tiles">
          {tables.map(t => {
            const s = state(t);
            return (
              <li key={t.id} className={`a-tile${s.tone === 'warn' || s.tone === 'bad' ? ` a-tile--${s.tone}` : ''}`}>
                <div className="a-tile__top">
                  <h2 className="a-tile__no"><small>Table</small>{t.table}</h2>
                  <div className="a-row" style={{ justifyContent: 'flex-end' }}>{t.test ? <Pill dot={false}>Test</Pill> : null}<Pill tone={s.tone}>{s.text}</Pill></div>
                </div>
                <dl className="a-tile__money">
                  <div><dt>{t.billTotal === undefined ? 'Ordered' : 'Bill'}</dt><dd>{rupees(t.billTotal ?? t.ordered)}</dd></div>
                  {t.paid ? <div><dt>Paid</dt><dd>{rupees(t.paid)}</dd></div> : null}
                  <div><dt>Open for</dt><dd>{since(t.openedAt)}</dd></div>
                </dl>
                <ol>
                  {[...t.rounds].reverse().map((r, i) => (
                    <li key={i} className="a-round">
                      <div className="a-round__top"><span>{clock(r.createdAt)}{r.source === 'pos' ? ', at the till' : ''}</span><Pill tone={KOT_TONE[r.status]}>{KOT_STATUS[r.status]}</Pill></div>
                      <ul className="a-qty">{r.items.map((x, j) => <li key={j}><b>{x.quantity}</b><span>{x.name}</span><span />{x.notes ? <i>{x.notes}</i> : null}</li>)}</ul>
                      {r.status === 'rejected' || r.status === 'failed' ? <p className="a-small" style={{ color: 'var(--a-bad)', marginTop: 4 }}>{r.reason ? `${r.reason}. ` : ''}Tell the guests and take the order at the table.</p> : null}
                    </li>
                  ))}
                </ol>
                <div className="a-tile__end">
                  <ClearTable table={t.table} id={t.id} text={warning(t)} />
                  {admin.role !== 'staff' ? <Link className="a-link" prefetch={false} href={`/owner/orders/${encodeURIComponent(t.id)}`}>Details</Link> : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : <Empty title="No open tables">Tables appear here as soon as guests order in the app.</Empty>}
    </Page>
  );
}
