import { cookies } from 'next/headers';
import { GUEST_COOKIE, guestStore, type GuestProfile } from '@/lib/guests';
import { noteEarlierToday, knowState } from '@/lib/member';
import { learnFromChat, memoryState, setConsent } from '@/lib/memory';
import { getChat, validChatId } from '@/lib/chats';

export const dynamic = 'force-dynamic';

async function signedIn(): Promise<GuestProfile | undefined> {
  const id = (await cookies()).get(GUEST_COOKIE)?.value;
  const profile = id ? await guestStore.get(id) : undefined;
  return profile?.account ? profile : undefined;
}

function view(p: GuestProfile | undefined) {
  if (!p) return { signedIn: false, state: 'off' as const, facts: [] };
  return {
    signedIn: true,
    state: memoryState(p),
    facts: (p.memory?.facts ?? []).map(f => ({ id: f.id, text: f.text, kind: f.kind, at: f.at })),
  };
}

export async function GET() {
  return Response.json(view(await signedIn()), { headers: { 'Cache-Control': 'no-store' } });
}

/** {action: 'consent', yes} · {action: 'forget', id} · {action: 'forgetAll'} · {action: 'learn', chatId} */
export async function POST(request: Request) {
  const profile = await signedIn();
  if (!profile) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { action?: unknown; yes?: unknown; id?: unknown; chatId?: unknown };
  // The chat UI calls this after each reply: learn from the saved chat.
  if (body.action === 'learn') {
    if (memoryState(profile) !== 'on' || !validChatId(body.chatId)) return Response.json({ ok: false });
    const chat = await getChat(body.chatId);
    if (!chat || chat.guestId !== profile.id) return Response.json({ ok: false });
    const needs = await learnFromChat(profile.id, chat.turns.filter(t => !t.failed).map(t => ({ role: t.role, text: t.text })));
    return Response.json({ ok: true, needs });
  }
  const updated = await guestStore.update(profile.id, p => {
    if (body.action === 'consent' && typeof body.yes === 'boolean') setConsent(p, body.yes);
    else if (body.action === 'forget' && typeof body.id === 'string' && p.memory) {
      p.memory.facts = p.memory.facts.filter(f => f.id !== body.id);
    } else if (body.action === 'forgetAll' && p.memory) p.memory.facts = [];
    return p;
  });
  if (body.action === 'consent' && updated && knowState(updated) === 'on') await noteEarlierToday(updated).catch(error => console.error('[member] earlier today', error));
  return Response.json(view(updated ?? undefined));
}
