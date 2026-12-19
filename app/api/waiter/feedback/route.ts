import { rateReply, validChatId } from '@/lib/chats';

export const dynamic = 'force-dynamic';

/** Guest's thumbs on a waiter reply: {chatId, reply (index), rating: 1 | -1 | null, reason?} */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { chatId?: unknown; reply?: unknown; rating?: unknown; reason?: unknown };
  const { chatId, reply, rating, reason } = body;
  if (!validChatId(chatId) || typeof reply !== 'number' || !Number.isInteger(reply) || reply < 0 || ![1, -1, null].includes(rating as number)) {
    return Response.json({ error: 'Bad request.' }, { status: 400 });
  }
  const ok = await rateReply(chatId, reply, rating as 1 | -1 | null, typeof reason === 'string' ? reason : undefined);
  return Response.json({ ok }, { status: ok ? 200 : 404 });
}
