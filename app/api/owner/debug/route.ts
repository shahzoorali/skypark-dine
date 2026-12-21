import { NextResponse } from 'next/server';
import { adminWith } from '@/lib/owner/auth';
import { logAdmin } from '@/lib/owner/log';
import { saveDebug } from '@/lib/debug';

export const dynamic = 'force-dynamic';

/** {on: boolean}  owner only, logged. On lasts 24 h. */
export async function POST(request: Request) {
  const admin = await adminWith('owner');
  if (!admin) return NextResponse.json({ error: 'Only owners can switch debug mode.' }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as { on?: unknown };
  if (typeof body.on !== 'boolean') return NextResponse.json({ error: 'Say on or off.' }, { status: 400 });
  const until = await saveDebug(body.on, admin.email);
  await logAdmin(admin.email, body.on ? 'switched debug mode on' : 'switched debug mode off', until ? `until ${until}` : undefined);
  return NextResponse.json({ ok: true, until: until ?? null });
}
