import { NextResponse } from 'next/server';
import { adminWith } from '@/lib/owner/auth';
import { ROLES, removeAdmin, setAdmin, validEmail, type Role } from '@/lib/owner/admins';
import { logAdmin } from '@/lib/owner/log';

export const dynamic = 'force-dynamic';

/** Owners only. {action: 'set', email, role} · {action: 'remove', email} */
export async function POST(request: Request) {
  const admin = await adminWith('owner');
  if (!admin) return NextResponse.json({ error: 'Only owners can change admins.' }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as { action?: unknown; email?: unknown; role?: unknown };
  if (!validEmail(body.email)) return NextResponse.json({ error: 'Enter a valid email.' }, { status: 400 });
  const email = body.email.trim().toLowerCase();
  if (email === admin.email) return NextResponse.json({ error: 'You can’t change your own access.' }, { status: 400 });
  try {
    if (body.action === 'set' && ROLES.includes(body.role as Role)) {
      await setAdmin(email, body.role as Role, admin.email);
      await logAdmin(admin.email, 'set admin', `${email} → ${body.role}`);
    } else if (body.action === 'remove') {
      await removeAdmin(email);
      await logAdmin(admin.email, 'removed admin', email);
    } else return NextResponse.json({ error: 'Bad request.' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
