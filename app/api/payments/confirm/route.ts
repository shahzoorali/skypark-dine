import { NextResponse } from 'next/server';
import { liveConfigFor } from '@/lib/live';
import { OrderError, cleanTable, confirmPayment } from '@/lib/orders';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const table = cleanTable(body?.table);
  if (!table) return NextResponse.json({ error: 'Unknown table.' }, { status: 400 });
  try {
    return NextResponse.json({ live: liveConfigFor(table, body?.k), ...await confirmPayment({ table, key: body?.k, orderId: String(body?.razorpay_order_id ?? ''), paymentId: String(body?.razorpay_payment_id ?? ''), signature: String(body?.razorpay_signature ?? '') }) });
  } catch (error) {
    if (error instanceof OrderError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[payments]', error);
    return NextResponse.json({ error: 'Something went wrong. Please pay at the counter.' }, { status: 500 });
  }
}
