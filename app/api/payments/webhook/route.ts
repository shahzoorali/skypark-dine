import { NextResponse } from 'next/server';
import { markPaid } from '@/lib/orders';
import { webhookSignatureValid } from '@/lib/payments/razorpay';
import { markSeen } from '@/lib/owner/health';

export const dynamic = 'force-dynamic';

/**
 * Razorpay webhook (Dashboard → Webhooks, event "payment.captured", secret in
 * RAZORPAY_WEBHOOK_SECRET). Backs up the browser: if the guest's phone dies
 * after paying, the table is still marked paid and PetPooja still settled.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!webhookSignatureValid(raw, request.headers.get('x-razorpay-signature') ?? '')) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const event = JSON.parse(raw) as {
    event?: string;
    payload?: { payment?: { entity?: { id?: string; order_id?: string; status?: string } } };
  };
  await markSeen('razorpay-webhook', event.event);
  const payment = event.payload?.payment?.entity;
  if (event.event === 'payment.captured' && payment?.order_id && payment.id) {
    await markPaid(payment.order_id, payment.id);
  }
  return NextResponse.json({ ok: true });
}
