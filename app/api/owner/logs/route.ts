import { NextResponse } from 'next/server';
import { adminWith } from '@/lib/owner/auth';
import { debugOn } from '@/lib/debug';
import { FILTERS, readLogs, type LogFilter } from '@/lib/owner/logs';

export const dynamic = 'force-dynamic';

/** GET ?minutes=&filter=&q=&after=  owners only, and only while debug mode is on. */
export async function GET(request: Request) {
  const admin = await adminWith('owner');
  if (!admin) return NextResponse.json({ error: 'Only owners can read the server log.' }, { status: 403 });
  if (!(await debugOn())) return NextResponse.json({ error: 'Debug mode is off.' }, { status: 409 });
  const u = new URL(request.url);
  const minutes = Math.min(180, Math.max(1, Number(u.searchParams.get('minutes')) || 15));
  const f = u.searchParams.get('filter') ?? 'all';
  const filter = (f in FILTERS ? f : 'all') as LogFilter;
  const after = Number(u.searchParams.get('after')) || undefined;
  try {
    const lines = await readLogs({ minutes, filter, search: u.searchParams.get('q') ?? '', after });
    return NextResponse.json({ lines }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    const err = e as Error;
    const msg = /AccessDenied|not authorized/i.test(err.name + err.message)
      ? 'The server is not allowed to read its log (policy read-app-logs on skypark-dine-compute).'
      : /credential/i.test(err.message) ? 'No AWS credentials here (local dev without AWS settings).' : err.message;
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
