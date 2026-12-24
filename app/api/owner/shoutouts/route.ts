import { NextResponse } from 'next/server';
import { notifyShoutouts } from '@/lib/live';
import { adminWith } from '@/lib/owner/auth';
import { logAdmin } from '@/lib/owner/log';
import { setClosed, setHidden } from '@/lib/shoutouts';

export const dynamic = 'force-dynamic';

/** { id, hide } — staff hide or show a message. { closed } — managers open or close the wall. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { id?: unknown; hide?: unknown; closed?: unknown } | null;
  const closing = typeof body?.closed === 'boolean';
  const admin = await adminWith(closing ? 'manager' : 'staff');
  if (!admin) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 });
  if (closing) {
    await setClosed(body.closed as boolean);
    await logAdmin(admin.email, body.closed ? 'closed shoutouts' : 'opened shoutouts');
  } else {
    if (typeof body?.id !== 'string' || typeof body.hide !== 'boolean') return NextResponse.json({ error: 'Bad request.' }, { status: 400 });
    const text = await setHidden(body.id, body.hide, admin.email);
    if (text === undefined) return NextResponse.json({ error: 'That message is no longer there.' }, { status: 404 });
    await logAdmin(admin.email, body.hide ? 'hid a shoutout' : 'showed a shoutout', text);
  }
  await notifyShoutouts();
  return NextResponse.json({ ok: true });
}
