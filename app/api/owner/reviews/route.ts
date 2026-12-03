import { NextResponse } from 'next/server';
import { isOwner } from '@/lib/owner/auth';
import { reviews } from '@/lib/reviews';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!(await isOwner())) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: unknown; status?: unknown } | null;
  const status = body?.status;
  if (typeof body?.id !== 'string' || (status !== 'approved' && status !== 'rejected')) {
    return NextResponse.json({ error: 'Bad request.' }, { status: 400 });
  }
  const ok = await reviews.setStatus(body.id, status);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
