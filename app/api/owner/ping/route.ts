import { NextResponse } from 'next/server';
import { adminWith } from '@/lib/owner/auth';

export const dynamic = 'force-dynamic';

/** Asked before a page refreshes itself, so an outage can't replace the live board with an error page. */
export async function GET() {
  return (await adminWith('staff')) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Sign in again.' }, { status: 401 });
}
