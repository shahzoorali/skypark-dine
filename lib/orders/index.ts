import { getMenu } from '@/lib/petpooja';
import type { MenuItem } from '@/lib/menu';
import { allSessions, openSessionFor, withSessions } from './store';
import * as petpooja from './petpooja';
import { checkoutSignatureValid, createRazorpayOrder, orderPayments, razorpayConfigured, razorpayKeyId } from '@/lib/payments/razorpay';
import type { Bill, Kot, KotItem, OrderingMode, SessionView, TableSession } from './types';

export type { SessionView } from './types';
import { creditPayment } from '@/lib/loyalty';
import { noteVisit } from '@/lib/member';
import { liveConfigFor, notifyPrinter } from '@/lib/live';
import { tableAllowed } from '@/lib/tableKey';

/**
 * Ordering mode (lib/orderingMode.ts — switched on /owner/mode, else ORDERING_MODE):
 *  off  (default) — menu only; nothing can be ordered.
 *  mock — the whole flow works but nothing reaches PetPooja: KOTs are
 *         "accepted" after a few seconds and the bill is worked out here.
 *  live — orders go to the PetPooja till.
 * A table keeps the mode it opened in (session.mode) until it closes, so a
 * switch mid-meal never sends a test table's rounds or payment for real (or
 * the reverse). "off" stops everything at once.
 */
import { orderingMode, loadOrderingMode } from '@/lib/orderingMode';
export { orderingMode, loadOrderingMode };
const tableMode = (s?: TableSession): OrderingMode => s?.mode ?? orderingMode();

export class OrderError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

const MAX_LINES = 30;
const MAX_QTY = 20;
/** A table can send at most this many rounds in 10 minutes. */
const MAX_KOTS_PER_10_MIN = 6;

export function cleanTable(table: unknown): string | undefined {
  if (typeof table !== 'string') return undefined;
  const t = table.trim();
  return /^[A-Za-z0-9 _-]{1,12}$/.test(t) ? t : undefined;
}

function publicView(session?: TableSession): SessionView['session'] {
  if (!session) return undefined;
  const { id: _id, petpoojaParentId: _p, payLock: _l, ...rest } = session;
  void _id; void _p; void _l;
  // Guest ids are cookie values: never show them to others at the table.
  return { ...rest, payments: rest.payments?.map(({ guestId: _g, claim: _c, ...p }) => (void _g, void _c, p)) };
}

/** Checkout closes itself after 5 minutes (client `timeout`), so a lock always outlives the payment window it guards. */
const LOCK_MS = 6 * 60 * 1000;
const activeLock = (s?: TableSession) => (s?.status === 'billed' && s.payLock && Date.parse(s.payLock.until) > Date.now() ? s.payLock : undefined);

/** Throws unless the request carries this table's QR code (when codes are required). */
export function checkTable(table: string, key: unknown): void {
  if (!tableAllowed(table, key)) throw new OrderError('Please scan the QR code on your table to order.', 403);
}

/** Paid in full through the app (the till may have closed the table since). */
const paidInApp = (s: TableSession) =>
  Boolean(s.bill) && Boolean(s.payments?.some(p => p.status === 'paid')) && remainingPaise(s) < 100;

/** Settled at the till: closed with a bill the app did not collect. A table closed without a bill was only cleared. */
const settledAtTill = (s: TableSession) => s.status === 'closed' && Boolean(s.bill) && !paidInApp(s);

/** The finished visit, for the phones that were part of it. No live channel: they are leaving the table. */
const paidView = (s: TableSession): SessionView =>
  ({ enabled: true, mode: tableMode(s), table: s.table, pay: 'none', session: publicView({ ...s, status: paidInApp(s) ? 'paid' : 'closed' }) });

/**
 * `visit` is the openedAt of the visit this phone is part of. Its finished bill
 * (paid in the app, or settled at the till) is shown after the table closes; anyone
 * else sees a paid table as empty, ready for the next guests.
 */
export async function viewFor(table?: string, key?: unknown, visit?: string | null): Promise<SessionView> {
  await loadOrderingMode();
  if (orderingMode() === 'off' || !table) return { enabled: false, mode: orderingMode(), table };
  if (!tableAllowed(table, key)) return { enabled: false, mode: orderingMode(), table, locked: true };
  const mine = visit ? (await allSessions()).find(s => s.table === table && s.openedAt === visit && (paidInApp(s) || settledAtTill(s))) : undefined;
  if (mine) return paidView(mine);
  let session = await openSessionFor(table);
  if (session?.status === 'paid') session = undefined;
  const mode = tableMode(session);
  const pay = razorpayConfigured(mode) ? 'razorpay' : mode === 'mock' ? 'simulate' : 'none';
  // Mock: the "kitchen" accepts a round 5 s after it was sent. Done on read,
  // because serverless hosts freeze timers once the response has gone.
  if (mode === 'mock' && session?.kots.some(k => k.status === 'sent' && Date.now() - Date.parse(k.createdAt) > 5000)) {
    for (const k of session.kots) {
      if (k.status === 'sent' && Date.now() - Date.parse(k.createdAt) > 5000) await updateKot(k.id, { status: 'accepted' });
    }
    session = await openSessionFor(table);
  }
  const lock = activeLock(session);
  const paying = lock ? { by: lock.by, ms: Date.parse(lock.until) - Date.now() } : undefined;
  return { enabled: true, mode, table, pay, session: publicView(session), paying, live: liveConfigFor(table, key) };
}

export interface CartLine { id: string; quantity: number; notes?: string }

/** Checks the cart against the live menu: real items, in stock, today's price. */
async function priceCart(table: string, lines: CartLine[]): Promise<KotItem[]> {
  if (!Array.isArray(lines) || lines.length === 0) throw new OrderError('Your order is empty.');
  if (lines.length > MAX_LINES) throw new OrderError('That is a lot of dishes — please order in two rounds.');

  // The saved menu (fetched by an admin): same dishes, ids and prices guests see.
  const menu = await getMenu({ tableNo: table });
  const byId = new Map<string, MenuItem>();
  for (const category of menu.categories) for (const item of category.items) byId.set(item.id, item);

  const merged = new Map<string, KotItem>();
  for (const line of lines) {
    const item = byId.get(String(line?.id));
    if (!item) throw new OrderError('One of the dishes is no longer on the menu. Please refresh.');
    if (!item.inStock) throw new OrderError(`Sorry, ${item.name} has just sold out.`);
    const quantity = Math.floor(Number(line.quantity));
    if (!(quantity >= 1 && quantity <= MAX_QTY)) throw new OrderError(`Please choose 1–${MAX_QTY} of ${item.name}.`);
    const notes = typeof line.notes === 'string' ? line.notes.trim().slice(0, 140) : '';
    const key = `${item.id}|${notes}`;
    const existing = merged.get(key);
    if (existing) existing.quantity = Math.min(MAX_QTY, existing.quantity + quantity);
    else merged.set(key, { id: item.id, name: item.name, quantity, price: item.price, notes: notes || undefined, diet: item.diet });
  }
  return [...merged.values()];
}

export async function placeOrder(input: {
  table: string;
  lines: CartLine[];
  customer?: { name?: string; mobile?: string };
  guests?: number;
  /** The table's QR code, so the reply is this phone's own view. */
  key?: unknown;
}): Promise<SessionView> {
  await loadOrderingMode();
  const appMode = orderingMode();
  if (appMode === 'off') throw new OrderError('Ordering from the table is not switched on yet.', 403);
  const items = await priceCart(input.table, input.lines);
  const name = input.customer?.name?.trim().slice(0, 40) || `Table ${input.table} guest`;
  const mobile = /^[6-9]\d{9}$/.test(input.customer?.mobile ?? '') ? input.customer!.mobile! : '';

  // Record the KOT first so a slow PetPooja reply cannot lose it.
  const { session, kot, mode } = await withSessions(sessions => {
    let session = sessions.find(s => s.table === input.table && s.status !== 'closed');
    // A fully paid table is finished: the next guests there start afresh,
    // even if the till has not sent "table closed" yet.
    if (session?.status === 'paid') {
      session.status = 'closed';
      session.closedAt = new Date().toISOString();
      session = undefined;
    }
    if (session && session.status !== 'open') {
      throw new OrderError('The bill for this table has been requested. Please ask our staff to add anything else.', 409);
    }
    if (!session) {
      session = { id: numericId(), table: input.table, openedAt: new Date().toISOString(), status: 'open', kots: [], mode: appMode };
      sessions.push(session);
    }
    const recent = session.kots.filter(k => k.source === 'app' && Date.now() - Date.parse(k.createdAt) < 10 * 60 * 1000);
    if (recent.length >= MAX_KOTS_PER_10_MIN) throw new OrderError('Lots of orders from this table just now — please ask our staff.', 429);
    const kot: Kot = { id: numericId(), createdAt: new Date().toISOString(), status: 'sending', source: 'app', items };
    session.kots.push(kot);
    return { session: { ...session }, kot, mode: tableMode(session) };
  });

  let update: Partial<Kot>;
  if (mode === 'mock') {
    update = { status: 'sent', petpoojaOrderId: `MOCK${Date.now()}` };
  } else {
    try {
      const reply = await petpooja.saveOrder({ sessionId: session.id, table: input.table, kot, customer: { name, mobile }, guests: input.guests });
      update = { status: reply.acceptanceMode === 'AUTO' ? 'accepted' : 'sent', petpoojaOrderId: reply.orderId };
    } catch (error) {
      await updateKot(kot.id, { status: 'failed', reason: (error as Error).message });
      throw new OrderError('We could not reach the kitchen. Please try again or ask our staff.', 502);
    }
  }
  await updateKot(kot.id, update);
  return viewFor(input.table, input.key);
}

async function updateKot(kotId: string, update: Partial<Kot>, by: 'ours' | 'petpooja' = 'ours') {
  return withSessions(sessions => {
    for (const session of sessions) {
      const kot = session.kots.find(k => (by === 'ours' ? k.id === kotId : k.petpoojaOrderId === kotId));
      if (kot) {
        Object.assign(kot, update);
        return true;
      }
    }
    return false;
  });
}

export async function askForBill(table: string, key?: unknown): Promise<SessionView> {
  await loadOrderingMode();
  if (orderingMode() === 'off') throw new OrderError('Ordering from the table is not switched on yet.', 403);
  const session = await openSessionFor(table);
  const mode = tableMode(session);
  if (!session || !session.kots.some(k => k.status === 'accepted' || k.status === 'sent')) {
    throw new OrderError('There is nothing on this table’s bill yet.', 404);
  }
  if (session.status !== 'open') return viewFor(table, key);

  if (mode === 'live') {
    try {
      await petpooja.requestBill({ sessionId: session.id, table });
    } catch {
      throw new OrderError('We could not ask for the bill just now. Please ask our staff.', 502);
    }
  }
  await withSessions(sessions => {
    const s = sessions.find(x => x.id === session.id);
    if (!s) return;
    s.status = 'bill_requested';
    if (mode === 'mock') s.bill = mockBill(s);
    if (mode === 'mock') s.status = 'billed';
  });
  return viewFor(table, key);
}

/** Mock only: a bill as the POS would work it out, with 5% GST on food. */
function mockBill(session: TableSession): Bill {
  const lines = session.kots.filter(k => k.status === 'accepted' || k.status === 'sent').flatMap(k => k.items);
  const itemTotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
  const half = Math.round(itemTotal * 0.025 * 100) / 100;
  return {
    invoiceId: `MOCK-${session.kots.length}`,
    itemTotal,
    discountTotal: 0,
    total: Math.round((itemTotal + half * 2) * 100) / 100,
    charges: [],
    taxes: [{ type: 'CGST', percent: 2.5, amount: half }, { type: 'SGST', percent: 2.5, amount: half }],
    receivedAt: new Date().toISOString(),
  };
}

/* ── Callbacks from the PetPooja till ── */

type Body = Record<string, unknown>;
const str = (v: unknown) => (v === undefined || v === null ? '' : String(v));
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

function itemsFrom(body: Body): KotItem[] {
  const items = Array.isArray(body.items) ? (body.items as Body[]) : [];
  return items.map(i => ({
    id: str(i.id),
    name: str(i.name),
    quantity: num(i.quantity),
    price: num(i.price),
    notes: str(i.instructions) || undefined,
    diet: i.is_veg === '1' ? 'veg' : 'nonveg',
  }));
}

/**
 * PetPooja (Dec 2026) accepts only numeric parent_order_id and unique_id for
 * outlet 83305: letters made save_order reply success but drop the KOT.
 * ms timestamp + 3 random digits: 16 digits, unique enough, under 2^53.
 */
function numericId(): string {
  return String(Date.now() * 1000 + Math.floor(Math.random() * 1000));
}

export async function applyCallback(event: string, body: Body): Promise<{ order_id?: string } | null> {
  if (str(body.outlet_id) !== process.env.PETPOOJA_REST_ID) return null;
  const parentId = str(body.parent_order_id);
  const orderId = str(body.petpooja_order_id || body.order_id);

  return withSessions(sessions => {
    // Exact id first. PetPooja's own parent id can carry over between visits to
    // one table (21 Dec: a 12:44 bill landed on a table finished at 10:53), so
    // that match only counts for a table still open, newest first.
    const ppParent = str(body.petpooja_parent_order_id);
    const latestOpen = [...sessions].reverse().filter(s => s.status !== 'closed' && s.status !== 'paid');
    const session = (parentId ? sessions.find(s => s.id === parentId) : undefined)
      ?? (ppParent ? latestOpen.find(s => s.petpoojaParentId === ppParent) : undefined)
      ?? latestOpen.find(s => s.kots.some(k => k.petpoojaOrderId === orderId));
    const kot = session?.kots.find(k => k.petpoojaOrderId === orderId);

    switch (event) {
      case 'add': {
        // Staff added a KOT at the till: show it on the guest's table too.
        const table = str(body.table_no);
        let target = session ?? sessions.find(s => s.table === table && s.status !== 'closed');
        if (!target && table) {
          target = { id: parentId || `POS${Date.now()}`, table, openedAt: new Date().toISOString(), status: 'open', kots: [], mode: 'live' };
          sessions.push(target);
        }
        if (target) {
          target.petpoojaParentId ||= str(body.petpooja_parent_order_id) || undefined;
          if (!target.kots.some(k => k.petpoojaOrderId === orderId)) {
            target.kots.push({ id: `pos-${orderId}`, petpoojaOrderId: orderId, createdAt: new Date().toISOString(), status: 'accepted', source: 'pos', items: itemsFrom(body) });
          }
        }
        return { order_id: str(body.petpooja_order_id) };
      }
      case 'edit':
        if (kot) kot.items = itemsFrom(body);
        return {};
      case 'confirm':
        if (kot) kot.status = 'accepted';
        return {};
      case 'reject':
        if (kot) { kot.status = 'rejected'; kot.reason = str(body.rejection_reason) || undefined; }
        return {};
      case 'cancel':
        if (kot) { kot.status = 'cancelled'; kot.reason = str(body.rejection_reason) || undefined; }
        return {};
      case 'bill':
        if (session) {
          if (session.status !== 'paid') session.status = 'billed';
          session.bill = {
            invoiceId: str(body.invoice_id),
            url: /^https:\/\//.test(str(body.bill_url)) ? str(body.bill_url) : undefined,
            itemTotal: num(body.item_total),
            discountTotal: num(body.discount_total),
            total: num(body.bill_total),
            charges: (Array.isArray(body.charges) ? (body.charges as Body[]) : []).map(c => ({ type: str(c.type), amount: num(c.amount) })),
            taxes: (Array.isArray(body.taxes) ? (body.taxes as Body[]) : []).map(t => ({ type: str(t.type), percent: num(t.percent), amount: num(t.amount) })),
            items: itemsFrom(body),
            receivedAt: new Date().toISOString(),
          };
        }
        return {};
      case 'close':
        if (session) { session.status = 'closed'; session.closedAt = new Date().toISOString(); }
        return {};
      default:
        return null;
    }
  });
}

/** Mock only: lets staff testing in mock mode clear a table. */
/** With `id`, closes only that visit. Returns how many were closed. */
export async function closeTable(table: string, id?: string): Promise<number> {
  return withSessions(sessions => {
    let n = 0;
    for (const s of sessions) if (s.table === table && s.status !== 'closed' && (!id || s.id === id)) { s.status = 'closed'; s.closedAt = new Date().toISOString(); n += 1; }
    return n;
  });
}

/* ── Paying the bill (in full, or split between people at the table) ── */

/** The random id a phone sends when paying (tells phones at one table apart). */
export const payerId = (v: unknown) => (typeof v === 'string' && /^[A-Za-z0-9-]{8,40}$/.test(v) ? v : '');

const paise = (rupees: number) => Math.round(rupees * 100);

/** Paise still owed on the bill, after payments that have gone through. */
export function remainingPaise(session: TableSession): number {
  if (!session.bill) return 0;
  const paid = (session.payments ?? []).filter(p => p.status === 'paid').reduce((sum, p) => sum + p.amount, 0);
  return Math.max(0, paise(session.bill.total) - paid);
}

/**
 * Starts a payment for `amountPaise` (a share of the bill) or, if omitted,
 * everything still owed. A share is capped at what is left, and a share that
 * would leave less than ₹1 behind takes the remainder too.
 */
export async function startPayment(table: string, amountPaise?: number, guestId?: string, payer = '', claim?: string): Promise<
  { kind: 'razorpay'; keyId: string; orderId: string; amount: number; table: string } | { kind: 'simulate'; amount: number } | { kind: 'paid'; view: SessionView }
> {
  await loadOrderingMode();
  if (orderingMode() === 'off') throw new OrderError('Ordering from the table is not switched on yet.', 403);
  const session = await openSessionFor(table);
  if (session?.status === 'paid') throw new OrderError('This bill is already paid.', 409);
  if (!session?.bill || session.status !== 'billed') throw new OrderError('The bill is not ready yet.', 409);
  const remaining = remainingPaise(session);
  if (remaining < 100) throw new OrderError('Nothing left to pay on this bill.', 409);

  let amount = Number.isFinite(amountPaise) ? Math.floor(amountPaise!) : remaining;
  if (amount < 100) throw new OrderError('The smallest share is ₹1.', 400);
  if (amount > remaining || remaining - amount < 100) amount = remaining;

  const mode = tableMode(session);
  if (!razorpayConfigured(mode)) {
    if (mode !== 'mock') throw new OrderError('Paying in the app is not set up yet. Please pay at the counter.', 503);
    return { kind: 'simulate', amount };
  }

  // An earlier attempt may have gone through without this phone hearing of it.
  const earlier = await checkWithRazorpay(session);
  if (earlier === 'paid') return { kind: 'paid', view: await finishedOr(session.id, table) };
  if (earlier === 'processing') throw new OrderError('A payment for this bill is still going through. Please wait a moment.', 409);
  if (earlier === 'unknown') throw new OrderError('We could not check your last payment. Please try again in a moment, or ask our staff.', 503);

  // One phone pays at a time. Taken in the same safe write that checks it is free.
  const reuse = await withSessions(sessions => {
    const s = sessions.find(x => x.id === session.id);
    if (!s?.bill || s.status !== 'billed') throw new OrderError('This bill is already paid or closed.', 409);
    const lock = activeLock(s);
    if (lock && lock.by !== payer) throw new OrderError('Someone at your table is paying this bill now.', 409);
    if (remainingPaise(s) !== remaining) throw new OrderError('The bill has just changed. Please check it and try again.', 409);
    s.payLock = { by: payer, until: new Date(Date.now() + LOCK_MS).toISOString() };
    // Same Razorpay order for every try: Razorpay takes one successful payment
    // per order and refunds a late second one, so a retry can't charge twice.
    const open = s.payments?.findLast(p => p.status === 'created' && p.amount === amount && !p.orderId.startsWith('SIM'));
    if (open) Object.assign(open, { guestId, claim });
    return open?.orderId;
  });
  const keyId = razorpayKeyId(mode);
  if (reuse) return { kind: 'razorpay', keyId, orderId: reuse, amount, table };

  const count = (session.payments ?? []).length + 1;
  let order;
  try {
    order = await createRazorpayOrder({
      amountPaise: amount,
      receipt: `${session.id}-${session.bill.invoiceId}-${count}`,
      notes: { table, invoice: session.bill.invoiceId, session: session.id, share: amount === remaining ? 'rest' : 'part', mode },
      mode,
    });
  } catch (error) {
    console.error('[payments] razorpay order failed', error);
    await releaseLock(session.id, payer);
    throw new OrderError('Payments are not working just now. Please pay at the counter.', 502);
  }
  await withSessions(sessions => {
    const s = sessions.find(x => x.id === session.id);
    if (s) (s.payments ??= []).push({ orderId: order.id, amount, status: 'created', guestId, claim });
  });
  return { kind: 'razorpay', keyId, orderId: order.id, amount, table };
}

async function releaseLock(sessionId: string, payer: string) {
  await withSessions(sessions => {
    const s = sessions.find(x => x.id === sessionId);
    if (s?.payLock?.by === payer) delete s.payLock;
  });
}

/** The finished bill if this visit is paid, else the table as it is now. */
async function finishedOr(sessionId: string, table: string, key?: unknown): Promise<SessionView> {
  const s = (await allSessions()).find(x => x.id === sessionId);
  return s && paidInApp(s) ? paidView(s) : viewFor(table, key);
}

export type PayState = 'paid' | 'processing' | 'open' | 'unknown';

/** A UPI request waits in the guest's UPI app as "created"; after this long it counts as abandoned. */
const UPI_WAIT_S = 120;

/** Asks Razorpay about this visit's unfinished payments and records any that went through. */
async function checkWithRazorpay(session: TableSession): Promise<PayState> {
  let state: PayState = 'open';
  for (const p of (session.payments ?? []).filter(p => p.status === 'created' && !p.orderId.startsWith('SIM'))) {
    try {
      const tries = await orderPayments(p.orderId, tableMode(session));
      const done = tries.find(t => t.status === 'captured');
      if (done) await markPaid(p.orderId, done.id);
      else if (tries.some(t => t.status === 'authorized' || (t.status === 'created' && t.method === 'upi' && Date.now() / 1000 - (t.created_at ?? 0) < UPI_WAIT_S))) {
        state = 'processing';
      }
    } catch (error) {
      console.error('[payments] could not check order with Razorpay', p.orderId, error);
      if (state === 'open') state = 'unknown';
    }
  }
  const now = (await allSessions()).find(s => s.id === session.id);
  return now && paidInApp(now) ? 'paid' : state;
}

/**
 * Where a phone's payment stands, after its checkout closed or its connection
 * dropped. If nothing is going through, its hold on the bill ends so others can pay.
 */
export async function paymentState(input: { table: string; key?: unknown; orderId?: string; payer?: string }): Promise<{ state: PayState; view: SessionView }> {
  await loadOrderingMode();
  const session = (input.orderId ? (await allSessions()).find(s => s.table === input.table && s.payments?.some(p => p.orderId === input.orderId)) : undefined)
    ?? await openSessionFor(input.table);
  if (!session) return { state: 'open', view: await viewFor(input.table, input.key) };
  const state = await checkWithRazorpay(session);
  if (state === 'open' && input.payer) await releaseLock(session.id, input.payer);
  return { state, view: await finishedOr(session.id, input.table, input.key) };
}

/** Browser says Checkout succeeded: trust it only if Razorpay's signature checks out. */
export async function confirmPayment(input: { table: string; key?: unknown; orderId: string; paymentId: string; signature: string }): Promise<SessionView> {
  if (!checkoutSignatureValid(input.orderId, input.paymentId, input.signature)) {
    throw new OrderError('We could not confirm that payment. If money was taken, show this screen to our staff.', 400);
  }
  await markPaid(input.orderId, input.paymentId);
  const paid = (await allSessions()).find(s => s.payments?.some(p => p.orderId === input.orderId));
  return paid && paidInApp(paid) ? paidView(paid) : viewFor(input.table, input.key);
}

/** Test mode without Razorpay keys: pretend the guest paid their share. */
export async function simulatePayment(table: string, amountPaise?: number, guestId?: string, key?: unknown, claim?: string): Promise<SessionView> {
  await loadOrderingMode();
  const mode = tableMode(await openSessionFor(table));
  if (mode !== 'mock' || razorpayConfigured(mode)) throw new OrderError('Not available.', 404);
  const start = await startPayment(table, amountPaise);
  if (start.kind !== 'simulate') throw new OrderError('Not available.', 404);
  const orderId = `SIM${Date.now()}`;
  const session = await openSessionFor(table);
  await withSessions(sessions => {
    const s = sessions.find(x => x.id === session?.id);
    if (s) (s.payments ??= []).push({ orderId, amount: start.amount, status: 'created', guestId, claim });
  });
  await markPaid(orderId, `SIMPAY${Date.now()}`);
  const paid = (await allSessions()).find(s => s.id === session?.id);
  return paid && paidInApp(paid) ? paidView(paid) : viewFor(table, key);
}

async function markCredited(orderId: string, credited: boolean, guestId?: string) {
  await withSessions(sessions => {
    const p = sessions.flatMap(s => s.payments ?? []).find(p => p.orderId === orderId);
    if (p) Object.assign(p, { credited }, guestId ? { guestId } : {});
  });
}

/** A phone's private claim code, or nothing if it isn't one. */
export const claimCode = (v: unknown) => (typeof v === 'string' && /^[a-f0-9]{32}$/.test(v) ? v : undefined);

/**
 * Puts what this phone paid, before its guest signed in, on their loyalty card,
 * and notes the visit if they said yes to visit history.
 * Each payment counts once, on one card, and only while its table is in the
 * shared document (12 h after it closed). Returns the paise added.
 */
export async function claimPayments(guestId: string, claim: string): Promise<number> {
  // Taken first, in one safe write, so two sign-ins can't both have it.
  const mine = await withSessions(sessions => sessions.flatMap(s => s.payments ?? [])
    .filter(p => p.claim === claim && p.status === 'paid' && !p.credited)
    .map(p => { p.credited = true; return { orderId: p.orderId, amount: p.amount }; }));
  let added = 0;
  for (const p of mine) {
    const ok = await creditPayment(guestId, p.amount, p.orderId);
    await markCredited(p.orderId, ok, ok ? guestId : undefined);
    if (ok) added += p.amount;
  }
  // Already said yes to visit history, but paid while signed out: that was a visit too.
  // (A first yes after this picks the visit up itself, in noteEarlierToday.)
  if (added) {
    for (const s of await allSessions()) {
      const paid = s.payments?.find(p => p.guestId === guestId && mine.some(m => m.orderId === p.orderId));
      if (paid) await noteVisit(guestId, 'paid', s.table, s, paid.paidAt);
    }
  }
  return added;
}

/**
 * Records one payment (once, whichever of Checkout or the webhook gets here
 * first). When the shares add up to the bill, the table is paid and PetPooja
 * is told the bill is settled.
 */
export async function markPaid(razorpayOrderId: string, paymentId: string): Promise<boolean> {
  const done = await withSessions(sessions => {
    const session = sessions.find(s => s.payments?.some(p => p.orderId === razorpayOrderId));
    const payment = session?.payments?.find(p => p.orderId === razorpayOrderId);
    if (!session || !payment || payment.status === 'paid') return null;
    payment.status = 'paid';
    payment.paymentId = paymentId;
    payment.paidAt = new Date().toISOString();
    delete session.payLock;
    // Only the payment that completes an open bill settles it. One that lands on a
    // bill already paid, or closed at the till, is kept and flagged in the admin.
    const fullyPaid = remainingPaise(session) < 100 && session.status !== 'paid' && session.status !== 'closed';
    if (fullyPaid) session.status = 'paid';
    return { session: structuredClone(session), fullyPaid, payment: structuredClone(payment) };
  });
  if (!done) return false;
  if (tableMode(done.session) === 'live') await notifyPrinter(); // "PAID ONLINE" slip at the counter

  // Loyalty: the final amount this guest paid fills their cups (once per payment).
  if (await creditPayment(done.payment.guestId, done.payment.amount, done.payment.orderId)) await markCredited(razorpayOrderId, true);
  await noteVisit(done.payment.guestId, 'paid', done.session.table, done.session);

  await loadOrderingMode();
  if (done.fullyPaid && tableMode(done.session) === 'live' && done.session.bill) {
    const paidTotal = (done.session.payments ?? []).filter(p => p.status === 'paid').reduce((s, p) => s + p.amount, 0) / 100;
    let settleError: string | undefined;
    try {
      await petpooja.settleBill({
        sessionId: done.session.id,
        table: done.session.table,
        invoiceId: done.session.bill.invoiceId,
        billAmount: done.session.bill.total,
        paid: paidTotal,
      });
    } catch (error) {
      settleError = (error as Error).message;
      console.error('[payments] PetPooja settlement failed — settle at the till', error);
    }
    await withSessions(sessions => {
      const s = sessions.find(x => x.id === done.session.id);
      if (s) { s.settled = !settleError; s.settleError = settleError; }
    });
    if (settleError) await notifyPrinter(); // "Settle by hand" slip
  }
  return true;
}