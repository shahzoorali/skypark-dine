import { NextResponse } from 'next/server';
import { adminWith } from '@/lib/owner/auth';
import { logAdmin } from '@/lib/owner/log';
import { reviews } from '@/lib/reviews';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const admin = await adminWith('manager');
  if (!admin) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: unknown; status?: unknown } | null;
  const status = body?.status;
  if (typeof body?.id !== 'string' || (status !== 'approved' && status !== 'rejected')) {
    return NextResponse.json({ error: 'Bad request.' }, { status: 400 });
  }
  const ok = await reviews.setStatus(body.id, status);
  if (ok) await logAdmin(admin.email, `review ${status}`, body.id);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
