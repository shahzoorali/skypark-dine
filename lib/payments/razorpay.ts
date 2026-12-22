import { dlog } from '@/lib/debug';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { orderingMode } from '@/lib/orderingMode';
import type { OrderingMode } from '@/lib/orders/types';

/**
 * Razorpay, called directly over its REST API (no SDK needed for two calls).
 * Server-side only: key secrets must never reach the browser.
 *
 * Two sets of keys, picked by the ordering mode (of the table, or the app's):
 * - live  → RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET / RAZORPAY_WEBHOOK_SECRET (rzp_live_…)
 * - mock or off → RAZORPAY_TEST_KEY_ID / RAZORPAY_TEST_KEY_SECRET / RAZORPAY_TEST_WEBHOOK_SECRET (rzp_test_…)
 * Live keys are never used for test orders, and test keys never for real
 * ones: a key of the wrong kind counts as not set (payment falls back to the
 * counter, or to the simulated payment in mock mode).
 */
export type KeySet = { kind: 'live' | 'test'; id: string; secret: string; webhookSecret?: string; problem?: string };

function set(kind: 'live' | 'test'): KeySet {
  const p = kind === 'live' ? 'RAZORPAY_' : 'RAZORPAY_TEST_';
  const id = process.env[`${p}KEY_ID`] ?? '';
  const secret = process.env[`${p}KEY_SECRET`] ?? '';
  const webhookSecret = process.env[`${p}WEBHOOK_SECRET`] || undefined;
  const wrong = id && !id.startsWith(kind === 'live' ? 'rzp_live_' : 'rzp_test_');
  return { kind, id, secret, webhookSecret, problem: wrong ? `${p}KEY_ID is not a ${kind} key (should start rzp_${kind}_)` : undefined };
}

/** The keys for an ordering mode (default: the app's mode now). */
export function activeKeys(mode: OrderingMode = orderingMode()): KeySet {
  return set(mode === 'live' ? 'live' : 'test');
}

export function razorpayConfigured(mode?: OrderingMode): boolean {
  const k = activeKeys(mode);
  return Boolean(k.id && k.secret && !k.problem);
}

export function razorpayKeyId(mode?: OrderingMode): string {
  return razorpayConfigured(mode) ? activeKeys(mode).id : '';
}

/** Both sets, for checking signatures (a payment may finish just after the mode changes). */
const secrets = (field: 'secret' | 'webhookSecret') =>
  [set('live'), set('test')].filter(k => !k.problem).map(k => k[field]).filter((s): s is string => !!s);

export async function createRazorpayOrder(input: {
  amountPaise: number;
  receipt: string;
  notes: Record<string, string>;
  mode?: OrderingMode;
}): Promise<{ id: string; amount: number; currency: string }> {
  if (!razorpayConfigured(input.mode)) throw new Error('Razorpay keys for this ordering mode are not set');
  const keys = activeKeys(input.mode);
  const auth = Buffer.from(`${keys.id}:${keys.secret}`).toString('base64');
  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Basic ${auth}` },
    body: JSON.stringify({
      amount: input.amountPaise,
      currency: 'INR',
      receipt: input.receipt.slice(0, 40),
      notes: input.notes,
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await response.json().catch(() => ({}))) as { id?: string; amount?: number; currency?: string; error?: { description?: string } };
  await dlog('razorpay', `create order HTTP ${response.status} (${input.mode ?? 'current'} keys)`, { amount: input.amountPaise, receipt: input.receipt, reply: data });
  if (!response.ok || !data.id) throw new Error(data.error?.description ?? `Razorpay order failed: HTTP ${response.status}`);
  return { id: data.id, amount: data.amount ?? input.amountPaise, currency: data.currency ?? 'INR' };
}

export interface RazorpayPayment { id: string; status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed'; method?: string; created_at?: number }

/** Every payment attempt on an order, straight from Razorpay. Throws if Razorpay can't be asked. */
export async function orderPayments(orderId: string, mode?: OrderingMode): Promise<RazorpayPayment[]> {
  const keys = activeKeys(mode);
  const auth = Buffer.from(`${keys.id}:${keys.secret}`).toString('base64');
  const response = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}/payments`, {
    headers: { Authorization: `Basic ${auth}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  const data = (await response.json().catch(() => null)) as { items?: RazorpayPayment[] } | null;
  await dlog('razorpay', `order payments HTTP ${response.status}`, { orderId, statuses: data?.items?.map(p => p.status) });
  if (!response.ok || !Array.isArray(data?.items)) throw new Error(`Razorpay order check failed: HTTP ${response.status}`);
  return data.items;
}

function safeEqualHex(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Checkout's success handler signature: HMAC-SHA256(order_id|payment_id, key secret). */
export function checkoutSignatureValid(orderId: string, paymentId: string, signature: string): boolean {
  if (!orderId || !paymentId || !signature) return false;
  return secrets('secret').some(secret => safeEqualHex(createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex'), signature));
}

/** Webhook signature: HMAC-SHA256(raw body, webhook secret) — Razorpay's test and live webhooks each have their own. */
export function webhookSignatureValid(rawBody: string, signature: string): boolean {
  if (!signature) return false;
  return secrets('webhookSecret').some(secret => safeEqualHex(createHmac('sha256', secret).update(rawBody).digest('hex'), signature));
}
