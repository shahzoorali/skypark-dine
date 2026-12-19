import { NextResponse } from 'next/server';
import { isOwner } from '@/lib/owner/auth';
import { reviewChat, setWaiterNotes, validChatId } from '@/lib/chats';

export const dynamic = 'force-dynamic';

/** {action: 'notes', text} · {action: 'review', id, note?, reviewed} */
export async function POST(request: Request) {
  if (!(await isOwner())) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { action?: unknown; text?: unknown; id?: unknown; note?: unknown; reviewed?: unknown };
  if (body.action === 'notes' && typeof body.text === 'string') {
    await setWaiterNotes(body.text);
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'review' && validChatId(body.id)) {
    const ok = await reviewChat(body.id, typeof body.note === 'string' ? body.note : undefined, body.reviewed === true);
    return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
  }
  return NextResponse.json({ error: 'Bad request.' }, { status: 400 });
}
