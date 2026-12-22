import type { Metadata } from 'next';
import { requireOwner } from '@/lib/owner/auth';
import { readLog, type LogEntry } from '@/lib/owner/log';
import { clock, longDay, person } from '@/lib/owner/format';
import { Card, Empty, Page, SearchForm } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'Activity — Skypark admin', robots: { index: false, follow: false } };

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireOwner('owner');
  const q = ((await searchParams).q ?? '').trim().slice(0, 80);
  const all = await readLog(14);
  const hits = q ? all.filter(e => `${person(e.by)} ${e.action} ${e.detail ?? ''}`.toLowerCase().includes(q.toLowerCase())) : all;
  const days = new Map<string, LogEntry[]>();
  for (const e of hits.slice(0, 500)) { const d = longDay(e.at); days.set(d, [...(days.get(d) ?? []), e]); }
  return (
    <Page narrow title="Activity" sub="What people did in the admin over the last 14 days, newest first.">
      <SearchForm action="/owner/log" q={q} placeholder="Person, action or table" />
      {[...days].map(([d, list]) => (
        <Card key={d} title={d}>
          <ul className="a-time">
            {list.map((e, i) => <li key={i}><time dateTime={e.at}>{clock(e.at)}</time><span><b style={{ fontWeight: 600 }}>{person(e.by)}</b> {e.action}{e.detail ? <span className="a-item__sub">{e.detail}</span> : null}</span></li>)}
          </ul>
        </Card>
      ))}
      {!hits.length ? <Empty title={q ? 'Nothing matches' : 'Nothing yet'} /> : null}
      {hits.length > 500 ? <p className="a-note">Showing the newest 500 of {hits.length}. Search to find older ones.</p> : null}
    </Page>
  );
}
