import { NextResponse } from 'next/server';
import { OrderError, checkTable, cleanTable, payerId, paymentState } from '@/lib/orders';

export const dynamic = 'force-dynamic';

/** "Did my payment go through?" — asked by a phone after checkout closes or its connection drops. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const table = cleanTable(body?.table);
  if (!table) return NextResponse.json({ error: 'Unknown table.' }, { status: 400 });
  try {
    checkTable(table, body?.k);
    const orderId = typeof body?.orderId === 'string' ? body.orderId : undefined;
    return NextResponse.json(await paymentState({ table, key: body?.k, orderId, payer: payerId(body?.payer) }), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof OrderError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[payments] status', error);
    return NextResponse.json({ error: 'Could not check the payment.' }, { status: 500 });
  }
}
