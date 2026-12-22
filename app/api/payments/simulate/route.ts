import { NextResponse } from 'next/server';
import { liveConfigFor } from '@/lib/live';
import { cookies } from 'next/headers';
import { GUEST_COOKIE } from '@/lib/guests';
import { OrderError, checkTable, claimCode, cleanTable, simulatePayment } from '@/lib/orders';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const table = cleanTable(body?.table);
  if (!table) return NextResponse.json({ error: 'Unknown table.' }, { status: 400 });
  try {
    checkTable(table, body?.k);
    const guestId = (await cookies()).get(GUEST_COOKIE)?.value;
    return NextResponse.json({ live: liveConfigFor(table, body?.k), ...await simulatePayment(table, body?.amount === undefined ? undefined : Number(body.amount), guestId, body?.k, claimCode(body?.claim)) });
  } catch (error) {
    if (error instanceof OrderError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[payments]', error);
    return NextResponse.json({ error: 'Something went wrong. Please pay at the counter.' }, { status: 500 });
  }
}
