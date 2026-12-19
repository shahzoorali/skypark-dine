import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireOwner } from '@/lib/owner/auth';
import { OwnerNav } from '@/components/OwnerNav';
import { chatCode, getChat, validChatId } from '@/lib/chats';
import { logView } from '@/lib/owner/log';
import { ChatReview } from '@/components/OwnerChats';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Chat — SKYPARK CAFE', robots: { index: false, follow: false } };

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default async function OwnerChatPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireOwner('manager');
  const { id } = await params;
  const chat = validChatId(id) ? await getChat(id) : null;
  if (!chat) notFound();
  await logView(admin.email, 'viewed chat', chatCode(chat.id));

  return (
    <main className="app owner">
      <OwnerNav admin={admin} active="/owner/chats" />
      <header className="owner__head">
        <div>
          <h1 className="owner__title">Chat with {chat.firstName ?? (chat.signedIn ? 'a signed-in guest' : 'a guest')}</h1>
          <p className="owner__sub">Conversation ID <strong className="ochat__code">{chatCode(chat.id)}</strong> <span className="owner__muted">({chat.id})</span>
            {chat.guestId ? <> · <Link href={`/owner/guests/${chat.guestId}`} prefetch={false}>Guest profile</Link></> : null}</p>
          <p className="owner__sub">
            <Link href="/owner/chats">← All chats</Link> · {when(chat.startedAt)}
            {chat.table ? ` · table ${chat.table}` : ''}{chat.dish ? ` · on “${chat.dish}”` : ''} · {chat.model}
          </p>
        </div>
      </header>

      <section className="owner__card ochat__log">
        {chat.turns.map((t, i) => (
          <div key={i} className={`ochat__turn ochat__turn--${t.role}`}>
            <p className={`chat__bubble chat__bubble--${t.role}`}>{t.text}</p>
            <span className="owner__muted">
              {when(t.at)}
              {t.firstWordMs ? ` · first word ${(t.firstWordMs / 1000).toFixed(1)} s` : ''}
              {t.failed ? ' · ⚠️ error' : ''}
              {t.rating === 1 ? ' · 👍' : t.rating === -1 ? ` · 👎${t.reason ? ` ${t.reason}` : ''}` : ''}
            </span>
          </div>
        ))}
      </section>

      <section className="owner__card">
        <h2 className="owner__h2">Review</h2>
        <ChatReview id={chat.id} note={chat.note} reviewed={chat.reviewed} />
        <p className="owner__fine">To change how the waiter answers, add a line to the <Link href="/owner/chats">instructions</Link>.</p>
      </section>
    </main>
  );
}
