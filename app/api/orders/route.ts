import { NextResponse } from 'next/server';
import { OrderError, cleanTable, placeOrder, viewFor } from '@/lib/orders';

export const dynamic = 'force-dynamic';

const hits = new Map<string, number[]>();
function throttled(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter(t => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 5;
}

export async function GET(request: Request) {
  const table = cleanTable(new URL(request.url).searchParams.get('table'));
  return NextResponse.json(await viewFor(table), { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  if (throttled(ip)) return NextResponse.json({ error: 'Please wait a moment before ordering again.' }, { status: 429 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const table = cleanTable(body?.table);
  if (!table) return NextResponse.json({ error: 'Scan the QR code on your table to order.' }, { status: 400 });

  try {
    const view = await placeOrder({
      table,
      lines: body?.lines as never,
      customer: typeof body?.customer === 'object' && body.customer ? (body.customer as { name?: string; mobile?: string }) : undefined,
    });
    return NextResponse.json(view);
  } catch (error) {
    if (error instanceof OrderError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[orders] place failed', error);
    return NextResponse.json({ error: 'Something went wrong. Please ask our staff.' }, { status: 500 });
  }
}
