import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireOwner } from '@/lib/owner/auth';
import { chatCode, getChat, validChatId } from '@/lib/chats';
import { modelLabel } from '@/lib/aiSettings';
import { logView } from '@/lib/owner/log';
import { clock, when } from '@/lib/owner/format';
import { ChatReview } from '@/components/admin/actions';
import { Card, Page, Pill } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'Chat — Skypark admin', robots: { index: false, follow: false } };

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireOwner('manager');
  const { id } = await params;
  const chat = validChatId(id) ? await getChat(id) : null;
  if (!chat) notFound();
  await logView(admin.email, 'viewed chat', chatCode(chat.id));
  return (
    <Page back={{ href: '/owner/chats', label: 'AI chats' }} title={<>{chat.firstName ?? (chat.signedIn ? 'Signed-in guest' : 'Guest')} {chat.reviewed ? <Pill tone="ok">Reviewed</Pill> : null}</>} sub={when(chat.startedAt)}>
      <div className="a-cols a-cols--wide">
        <section className="a-card a-chat" aria-label="Conversation">
          {chat.turns.map((t, i) => (
            <div key={i} className={`a-turn${t.role === 'user' ? ' a-turn--user' : ''}${t.rating === -1 || t.failed ? ' a-turn--bad' : ''}`}>
              <p>{t.text}</p>
              <small>
                {[clock(t.at), t.firstWordMs ? `answered in ${(t.firstWordMs / 1000).toFixed(1)} s` : '', t.failed ? 'error' : '', t.rating === 1 ? 'guest liked this' : t.rating === -1 ? `guest didn’t like this${t.reason ? `: ${t.reason}` : ''}` : ''].filter(Boolean).join(', ')}
              </small>
            </div>
          ))}
        </section>
        <div className="a-stack">
          <Card title="Review">
            <ChatReview id={chat.id} note={chat.note} reviewed={chat.reviewed} />
            <p className="a-note">To change how the waiter answers, edit its <Link className="a-link" href="/owner/ai">instructions</Link>.</p>
          </Card>
          <Card title="Details">
            <dl className="a-dl">
              <dt>Chat ID</dt><dd className="a-mono">{chatCode(chat.id)}</dd>
              {chat.table ? <><dt>Table</dt><dd>{chat.table}</dd></> : null}
              {chat.dish ? <><dt>Asked on</dt><dd>{chat.dish}</dd></> : null}
              {chat.guestId ? <><dt>Guest</dt><dd><Link className="a-link" href={`/owner/guests/${encodeURIComponent(chat.guestId)}`} prefetch={false}>Open profile</Link></dd></> : null}
              <dt>Model</dt><dd>{modelLabel(chat.model)}</dd>
            </dl>
          </Card>
        </div>
      </div>
    </Page>
  );
}
