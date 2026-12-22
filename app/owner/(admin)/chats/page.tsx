import type { Metadata } from 'next';
import Link from 'next/link';
import { requireOwner } from '@/lib/owner/auth';
import { allChats, chatCode, chatStats, RETENTION_DAYS, type Chat } from '@/lib/chats';
import { plural, when } from '@/lib/owner/format';
import { Empty, Figures, Page, Pill, SearchForm, Segments } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'AI chats — Skypark admin', robots: { index: false, follow: false } };

const FILTERS = { all: 'All', open: 'To review', down: 'Bad answers', failed: 'Errors' } as const;
type Filter = keyof typeof FILTERS;

function matches(c: Chat, f: Filter) {
  if (f === 'down') return c.turns.some(t => t.rating === -1) && !c.reviewed;
  if (f === 'failed') return c.turns.some(t => t.failed);
  if (f === 'open') return !c.reviewed;
  return true;
}

type Props = { searchParams: Promise<{ f?: string; q?: string }> };

/** Matches a conversation ID (C-XXXXXXXX, with or without C-, or the full id) or words in the messages. */
function found(c: Chat, q: string) {
  if (!q) return true;
  const code = q.toUpperCase().match(/^(?:C-)?([0-9A-F]{4,8})$/)?.[1];
  if (code && chatCode(c.id).slice(2).startsWith(code)) return true;
  if (c.id === q) return true;
  const needle = q.toLowerCase();
  return c.turns.some(t => t.text.toLowerCase().includes(needle));
}

const lastWeek = (chats: Chat[]) => { const from = Date.now() - 7 * 86400000; return chats.filter(c => Date.parse(c.updatedAt) > from); };
const isDown = (c: Chat) => c.turns.some(t => t.rating === -1);

export default async function ChatsPage({ searchParams }: Props) {
  await requireOwner('manager');
  const sp = await searchParams;
  const q = (sp.q ?? '').trim().slice(0, 80);
  const filter: Filter = sp.f && Object.hasOwn(FILTERS, sp.f) ? (sp.f as Filter) : 'all';
  const chats = await allChats();
  const s = chatStats(lastWeek(chats));
  const hits = chats.filter(c => found(c, q));
  const match = hits.filter(c => matches(c, filter));
  const href = (f: Filter) => `/owner/chats?${new URLSearchParams({ ...(q ? { q } : {}), ...(f !== 'all' ? { f } : {}) })}`;
  return (
    <Page title="AI chats" sub={<>What guests ask the AI waiter, kept for {RETENTION_DAYS} days. To change how it answers, edit its <Link className="a-link" href="/owner/ai">instructions</Link>.</>}>
      <Figures label="Last 7 days" items={[
        { name: 'Questions, 7 days', value: s.questions, note: `in ${plural(s.chats, 'chat')}` },
        { name: 'Good answers', value: s.up, note: 'rated by guests' },
        { name: 'Bad answers', value: s.down, note: s.downOpen ? `${plural(s.downOpen, 'chat')} to review` : 'all reviewed' },
        { name: 'Typical wait', value: s.medianFirstWordMs ? `${(s.medianFirstWordMs / 1000).toFixed(1)} s` : '—', note: s.failed ? plural(s.failed, 'error') : 'no errors' },
      ]} />
      <div className="a-tools">
        <SearchForm action="/owner/chats" q={q} placeholder="Words in a chat, or its ID" keep={{ f: filter === 'all' ? undefined : filter }} />
        <Segments label="Show" items={(Object.keys(FILTERS) as Filter[]).map(k => ({ href: href(k), label: FILTERS[k], on: k === filter, count: hits.filter(c => matches(c, k)).length }))} />
      </div>
      {match.length ? (
        <ul className="a-list--flush">
          {match.slice(0, 100).map(c => (
            <li key={c.id}>
              <Link className="a-item" href={`/owner/chats/${c.id}`} prefetch={false}>
                <span>
                  <span className="a-clip" style={{ fontWeight: 500 }}>{c.turns.find(t => t.role === 'user')?.text}</span>
                  <span className="a-item__sub">{c.firstName ?? (c.signedIn ? 'Signed-in guest' : 'Guest')}{c.table ? `, table ${c.table}` : ''}, {when(c.updatedAt)}, {plural(c.turns.filter(t => t.role === 'user').length, 'question')}</span>
                </span>
                <span className="a-item__end">
                  {c.turns.some(t => t.failed) ? <Pill tone="bad">Error</Pill> : isDown(c) ? <Pill tone={c.reviewed ? 'plain' : 'warn'}>Bad answer</Pill> : c.turns.some(t => t.rating === 1) ? <Pill tone="ok">Good</Pill> : c.reviewed ? <Pill>Reviewed</Pill> : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <Empty title={q ? 'No chats match' : 'Nothing here'}>{filter === 'all' && !q ? 'Chats appear when guests ask the AI waiter something.' : undefined}</Empty>}
      {match.length > 100 ? <p className="a-note">Showing the newest 100 of {match.length}.</p> : null}
    </Page>
  );
}
