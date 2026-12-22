import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { OrderError, checkTable, cleanTable, placeOrder, viewFor } from '@/lib/orders';
import { liveConfigFor } from '@/lib/live';
import { CONSENT_COOKIE, GUEST_COOKIE, guestStore, recordOrder } from '@/lib/guests';
import { slugify } from '@/lib/photos';
import type { KotItem } from '@/lib/orders/types';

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
  const params = new URL(request.url).searchParams;
  const table = cleanTable(params.get('table'));
  return NextResponse.json(await viewFor(table, params.get('k'), params.get('v')), { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  if (throttled(ip)) return NextResponse.json({ error: 'Please wait a moment before ordering again.' }, { status: 429 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const table = cleanTable(body?.table);
  if (!table) return NextResponse.json({ error: 'Scan the QR code on your table to order.' }, { status: 400 });

  try {
    checkTable(table, body?.k);
    const view = await placeOrder({
      table,
      key: body?.k,
      lines: body?.lines as never,
      customer: typeof body?.customer === 'object' && body.customer ? (body.customer as { name?: string; mobile?: string }) : undefined,
    });
    const latest = view.session?.kots.filter(k => k.source === 'app').at(-1);
    if (latest) await rememberOrder(table, latest.items).catch(e => console.error('[orders] guest history', e));
    return NextResponse.json({ ...view, live: liveConfigFor(table, body?.k) });
  } catch (error) {
    if (error instanceof OrderError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[orders] place failed', error);
    return NextResponse.json({ error: 'Something went wrong. Please ask our staff.' }, { status: 500 });
  }
}

/** Adds the round to the guest's history when they have agreed to personalisation. */
async function rememberOrder(table: string, items: KotItem[]) {
  const jar = await cookies();
  const id = jar.get(GUEST_COOKIE)?.value;
  if (jar.get(CONSENT_COOKIE)?.value !== 'yes' || !id) return;
  const profile = await guestStore.get(id);
  if (!profile) return;
  await guestStore.save(recordOrder(profile, {
    at: new Date().toISOString(),
    table,
    items: items.map(i => ({ id: i.id, slug: slugify(i.name), name: i.name, quantity: i.quantity, price: i.price })),
  }));
}
