import { dlog } from '@/lib/debug';
import { PetpoojaError } from '@/lib/petpooja';
import type { Kot } from './types';

/**
 * PetPooja DineIn ordering calls (save_order, request_bill, bill_settlement),
 * per "Petpooja DineIn API (New Flow)". Server-side only.
 *
 * Production details from PetPooja (Dec 2026):
 *  - base URL https://ordgendineincb.petpooja.com (save_order, request_bill,
 *    bill_settlement); outlet m5odcjr4; platform_id 368084,
 *    platform name "Sky Park DineIn API"; same app-key/secret/access-token.
 *  - No sandbox: tests go to the live outlet's till.
 *  - Custom payment types are not supported: bill_settlement closes the table
 *    and the POS settles it with its default payment mode.
 *  - No IP whitelisting for now.
 */

function config() {
  const base = process.env.PETPOOJA_ORDER_BASE_URL?.replace(/\/+$/, '');
  const restId = process.env.PETPOOJA_REST_ID;
  const platformId = process.env.PETPOOJA_PLATFORM_ID;
  if (!base || !restId || !platformId) {
    throw new PetpoojaError(
      'Ordering is set to live but PETPOOJA_ORDER_BASE_URL, PETPOOJA_REST_ID or PETPOOJA_PLATFORM_ID is missing.',
    );
  }
  return {
    base,
    restId,
    platformId,
    platformName: process.env.PETPOOJA_PLATFORM_NAME || 'Sky Park DineIn API',
    auth: {
      'app-key': process.env.PETPOOJA_APP_KEY,
      'app-secret': process.env.PETPOOJA_APP_SECRET,
      'access-token': process.env.PETPOOJA_ACCESS_TOKEN,
    },
  };
}

/** Where PetPooja posts KOT and bill updates; it appends /add, /confirm, … */
export function callbackBase(): string {
  const site = process.env.PUBLIC_BASE_URL?.replace(/\/+$/, '');
  const secret = process.env.PETPOOJA_CALLBACK_SECRET;
  return site && secret ? `${site}/api/petpooja/cb/${secret}` : '';
}

interface PetpoojaReply {
  success?: boolean;
  status_code?: number;
  message?: string;
  order_id?: number | string;
  acceptance_mode?: 'AUTO' | 'MANUAL';
}

async function post(path: string, body: unknown): Promise<PetpoojaReply> {
  const { base } = config();
  await dlog('petpooja', `→ ${path}`, body);
  const response = await fetch(`${base}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  });
  const reply = (await response.json().catch(() => ({}))) as PetpoojaReply;
  await dlog('petpooja', `← ${path} HTTP ${response.status}`, reply);
  if (!response.ok || reply.success !== true) {
    throw new PetpoojaError(reply.message || `PetPooja ${path} failed: HTTP ${response.status}`);
  }
  return reply;
}

/** PetPooja wants local (IST) time as "yyyy-mm-dd HH:mm:ss". */
export function istStamp(date = new Date()): string {
  const ist = new Date(date.getTime() + 330 * 60 * 1000);
  return ist.toISOString().slice(0, 19).replace('T', ' ');
}

export async function saveOrder(input: {
  sessionId: string;
  table: string;
  kot: Kot;
  customer: { name: string; mobile: string };
  guests?: number;
}): Promise<{ orderId: string; acceptanceMode?: string }> {
  const { restId, platformId, platformName, auth } = config();
  const reply = await post('save_order', {
    ...auth,
    outlet_id: restId,
    platform_id: Number(platformId),
    platform_name: platformName,
    kot_info: {
      restaurant: { rest_id: restId },
      customer: { name: input.customer.name, mobile: input.customer.mobile, address: '' },
      kot: {
        unique_id: input.kot.id,
        order_type: 'D',
        table_no: input.table,
        parent_order_id: input.sessionId,
        no_of_persons: input.guests ? String(input.guests) : '',
        created_on: istStamp(new Date(input.kot.createdAt)),
        callback_url: callbackBase(),
      },
      kot_items: input.kot.items.map(item => ({
        id: item.id,
        name: item.name,
        quantity: item.quantity,
        special_notes: item.notes ?? '',
        addon_items: [],
        variant: {},
        fixed_per: 0,
        markup_price: 0,
        attribute: item.diet === 'veg' ? '1' : item.diet === 'egg' ? '24' : item.diet === 'nonveg' ? '2' : '5',
        total_price: item.price * item.quantity,
      })),
    },
  });
  return { orderId: String(reply.order_id ?? ''), acceptanceMode: reply.acceptance_mode };
}

export async function requestBill(input: { sessionId: string; table: string }): Promise<void> {
  const { restId, platformId, auth } = config();
  await post('request_bill', {
    ...auth,
    outlet_id: restId,
    parent_order_id: input.sessionId,
    table_no: input.table,
    platform_id: Number(platformId),
  });
}

/** For when online payment is added: tells PetPooja the bill is paid. */
export async function settleBill(input: {
  sessionId: string;
  table: string;
  invoiceId: string;
  billAmount: number;
  paid: number;
}): Promise<void> {
  const { restId, platformId, auth } = config();
  await post('bill_settlement', {
    ...auth,
    bill_amount: input.billAmount,
    amount_receivable: input.paid,
    thirdparty_discount: 0,
    user_paid: input.paid,
    merchant_discount: 0,
    outlet_id: restId,
    platform_id: Number(platformId),
    parent_order_id: input.sessionId,
    table_no: input.table,
    invoice_id: Number(input.invoiceId),
    created_date: istStamp().slice(0, 10),
  });
}
