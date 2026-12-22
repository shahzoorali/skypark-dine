import type { Metadata } from 'next';
import { requireOwner } from '@/lib/owner/auth';
import { reviewList } from '@/lib/owner/stats';
import { when } from '@/lib/owner/format';
import { ReviewButtons } from '@/components/admin/actions';
import { Empty, Page, Segments } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'Reviews — Skypark admin', robots: { index: false, follow: false } };

const VIEWS = { pending: 'To check', approved: 'Published', rejected: 'Hidden' } as const;
type View = keyof typeof VIEWS;

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  await requireOwner('manager');
  const v = (await searchParams).v;
  const view: View = v && Object.hasOwn(VIEWS, v) ? (v as View) : 'pending';
  const all = await reviewList();
  const live = all.filter(r => r.status === 'approved');
  const shown = all.filter(r => r.status === view);
  return (
    <Page narrow title="Reviews" sub={live.length ? `Guests see ${live.length} published, ${(live.reduce((n, r) => n + r.rating, 0) / live.length).toFixed(1)} of 5 on average. New ones stay hidden until you publish them.` : 'New reviews stay hidden from guests until you publish them.'}>
      <div><Segments label="Reviews" items={(Object.keys(VIEWS) as View[]).map(k => ({ href: k === 'pending' ? '/owner/reviews' : `/owner/reviews?v=${k}`, label: VIEWS[k], on: k === view, count: all.filter(r => r.status === k).length }))} /></div>
      {shown.length ? (
        <ul className="a-list--flush">
          {shown.slice(0, 200).map(r => (
            <li key={r.id} style={{ padding: 18 }}>
              <div className="a-setting"><b style={{ fontWeight: 600 }}>{r.dishName}</b><span className="a-dim" aria-label={`${r.rating} of 5`}>{r.rating} of 5 <span aria-hidden="true" style={{ color: 'var(--a-brand)' }}>★</span></span></div>
              <p style={{ margin: '6px 0' }}>{r.text}</p>
              <p className="a-note">{r.name}, {when(r.createdAt)}</p>
              <ReviewButtons id={r.id} status={r.status} />
            </li>
          ))}
        </ul>
      ) : <Empty title={view === 'pending' ? 'All caught up' : view === 'approved' ? 'Nothing published yet' : 'Nothing hidden'}>{view === 'pending' ? 'New reviews from dish pages land here.' : undefined}</Empty>}
    </Page>
  );
}
