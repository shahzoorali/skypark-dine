import { NextResponse } from 'next/server';
import { syncPrinter } from '@/lib/printer';

export const dynamic = 'force-dynamic';

/** The counter program: Bearer token, {printer, version, done:[{id, rev, ok, note}]} → {jobs, live, every}. */
export async function POST(request: Request) {
  const token = request.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1] ?? '';
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const result = await syncPrinter(token, body ?? {});
  if (!result) return NextResponse.json({ error: 'This computer is no longer connected. Enter a new code from admin.' }, { status: 401 });
  return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
}
