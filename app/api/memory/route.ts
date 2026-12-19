import { cookies } from 'next/headers';
import { GUEST_COOKIE, guestStore, type GuestProfile } from '@/lib/guests';
import { memoryState, setConsent } from '@/lib/memory';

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

/** {action: 'consent', yes} · {action: 'forget', id} · {action: 'forgetAll'} */
export async function POST(request: Request) {
  const profile = await signedIn();
  if (!profile) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { action?: unknown; yes?: unknown; id?: unknown };
  const updated = await guestStore.update(profile.id, p => {
    if (body.action === 'consent' && typeof body.yes === 'boolean') setConsent(p, body.yes);
    else if (body.action === 'forget' && typeof body.id === 'string' && p.memory) {
      p.memory.facts = p.memory.facts.filter(f => f.id !== body.id);
    } else if (body.action === 'forgetAll' && p.memory) p.memory.facts = [];
    return p;
  });
  return Response.json(view(updated ?? undefined));
}
