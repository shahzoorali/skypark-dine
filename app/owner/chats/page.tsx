import type { Metadata } from 'next';
import Link from 'next/link';
import { requireOwner } from '@/lib/owner/auth';
import { OwnerNav } from '@/components/OwnerNav';
import { allChats, chatCode, chatStats, getWaiterNotes, RETENTION_DAYS, type Chat } from '@/lib/chats';
import { WaiterNotesForm } from '@/components/OwnerChats';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'AI waiter chats — SKYPARK CAFE', robots: { index: false, follow: false } };

const FILTERS = { all: 'All', down: '👎 Bad answers', failed: '⚠️ Errors', open: 'Not reviewed' } as const;
type Filter = keyof typeof FILTERS;

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function matches(c: Chat, f: Filter) {
  if (f === 'down') return c.turns.some(t => t.rating === -1);
  if (f === 'failed') return c.turns.some(t => t.failed);
  if (f === 'open') return !c.reviewed;
  return true;
}

type Props = { searchParams: Promise<{ f?: string; q?: string }> };

/** Matches a conversation ID (C-XXXXXXXX, with or without C-, or the full id) or words in the messages. */
function found(c: Chat, q: string) {
  if (!q) return true;
  const code = q.toUpperCase().replace(/^C-?/, '').replace(/[^0-9A-F]/g, '');
  if (code.length >= 4 && chatCode(c.id).slice(2).startsWith(code)) return true;
  if (c.id === q) return true;
  const needle = q.toLowerCase();
  return c.turns.some(t => t.text.toLowerCase().includes(needle));
}

export default async function OwnerChatsPage({ searchParams }: Props) {
  const admin = await requireOwner('manager');
  const sp = await searchParams;
  const f = (sp.f ?? 'all') as Filter;
  const q = (sp.q ?? '').trim().slice(0, 80);
  const filter: Filter = f in FILTERS ? f : 'all';
  const [chats, notes] = await Promise.all([allChats(), getWaiterNotes()]);
  const week = chats.filter(c => Date.parse(c.updatedAt) > Date.now() - 7 * 86400000);
  const s = chatStats(week);
  const shown = chats.filter(c => matches(c, filter) && found(c, q)).slice(0, 100);

  return (
    <main className="app owner">
      <OwnerNav admin={admin} active="/owner/chats" />
      <header className="owner__head">
        <div>
          <h1 className="owner__title">AI waiter chats</h1>
          <p className="owner__sub">kept {RETENTION_DAYS} days</p>
        </div>
      </header>

      <section className="owner__kpis" aria-label="Last 7 days">
        <div className="kpi"><span className="kpi__value">{s.chats}</span><span className="kpi__label">Chats · {s.questions} questions (7 days)</span></div>
        <div className="kpi"><span className="kpi__value">👍 {s.up} · 👎 {s.down}</span><span className="kpi__label">Guest ratings</span></div>
        <div className="kpi"><span className="kpi__value">{s.medianFirstWordMs ? `${(s.medianFirstWordMs / 1000).toFixed(1)} s` : '—'}</span><span className="kpi__label">Typical wait for first word</span></div>
        <div className="kpi"><span className="kpi__value">{s.failed}</span><span className="kpi__label">Errors</span></div>
      </section>

      <section className="owner__card">
        <h2 className="owner__h2">Instructions for the waiter</h2>
        <p className="owner__fine">Added to every chat. Use this to fix what you see below: push a dish, correct a mistake, note what&apos;s out today.</p>
        <WaiterNotesForm initial={notes.text} />
      </section>

      <section className="owner__card">
        <form className="oadmin__add" action="/owner/chats" style={{ marginBottom: 12 }}>
          <input name="q" defaultValue={q} placeholder="Conversation ID (C-…) or words in the chat" aria-label="Search chats" />
          {filter !== 'all' ? <input type="hidden" name="f" value={filter} /> : null}
          <button className="owner__btn owner__btn--ok">Search</button>
        </form>
        <nav className="ochat__filters">
          {(Object.keys(FILTERS) as Filter[]).map(k => (
            <Link key={k} href={k === 'all' ? '/owner/chats' : `/owner/chats?f=${k}`} className={`chat__chip${k === filter ? ' chat__chip--yes' : ''}`}>
              {FILTERS[k]} <span className="owner__muted">{chats.filter(c => matches(c, k)).length}</span>
            </Link>
          ))}
        </nav>
        {shown.length ? (
          <ul className="ochat__list">
            {shown.map(c => {
              const first = c.turns.find(t => t.role === 'user')?.text ?? '';
              const down = c.turns.filter(t => t.rating === -1).length, up = c.turns.filter(t => t.rating === 1).length;
              return (
                <li key={c.id}>
                  <Link href={`/owner/chats/${c.id}`} prefetch={false} className="ochat__item">
                    <span className="ochat__q">“{first.slice(0, 120)}”</span>
                    <span className="owner__muted">
                      <strong>{chatCode(c.id)}</strong> · {when(c.updatedAt)} · {c.turns.filter(t => t.role === 'user').length} msgs · {c.firstName ?? (c.signedIn ? 'Signed in' : 'Guest')}
                      {c.table ? ` · table ${c.table}` : ''}{up ? ` · 👍${up}` : ''}{down ? ` · 👎${down}` : ''}
                      {c.turns.some(t => t.failed) ? ' · ⚠️' : ''}{c.reviewed ? ' · ✓ reviewed' : ''}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : <p className="owner__fine">No chats here yet.</p>}
      </section>
    </main>
  );
}
