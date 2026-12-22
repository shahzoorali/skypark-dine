'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { SessionView } from '@/lib/orders/types';
import { FoodIcon } from '@/components/FoodIcons';
import { JoinBeforePayHint } from '@/components/Loyalty';
import { currentVisit, finishVisit, rememberVisit, visitEnded } from '@/lib/visit';
import { business, fullAddress } from '@/config/business';

/* ── Cart: one per table, kept in localStorage so a reload keeps it ── */

export interface CartLine {
  id: string;
  name: string;
  price: number;
  diet: string;
  quantity: number;
  notes?: string;
}

interface CartState { table?: string; lines: CartLine[] }

const KEY = 'sp_cart';
const EMPTY: CartState = { lines: [] };
let cart: CartState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as CartState | null;
    if (saved && Array.isArray(saved.lines)) cart = saved;
  } catch { /* ignore a corrupt cart */ }
}

function setCart(next: CartState) {
  cart = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ }
  listeners.forEach(l => l());
}

function subscribe(listener: () => void) {
  load();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The cart for this table; a cart left from another table is ignored. */
export function useCart(table?: string): CartLine[] {
  const state = useSyncExternalStore(subscribe, () => { load(); return cart; }, () => EMPTY);
  return state.table === table ? state.lines : [];
}

function changeQty(table: string, item: Omit<CartLine, 'quantity'>, delta: number) {
  const lines = cart.table === table ? [...cart.lines] : [];
  const index = lines.findIndex(l => l.id === item.id);
  if (index === -1) {
    if (delta > 0) lines.push({ ...item, quantity: Math.min(20, delta) });
  } else {
    const quantity = Math.min(20, lines[index].quantity + delta);
    if (quantity <= 0) lines.splice(index, 1);
    else lines[index] = { ...lines[index], quantity };
  }
  setCart({ table, lines });
}

/** Puts a whole earlier order in the cart (used by "Order again"). */
export function addLinesToCart(table: string, items: Omit<CartLine, 'notes'>[]) {
  load();
  for (const item of items) changeQty(table, { id: item.id, name: item.name, price: item.price, diet: item.diet }, item.quantity);
}

function setNotes(table: string, id: string, notes: string) {
  setCart({ table, lines: cart.lines.map(l => (l.id === id ? { ...l, notes } : l)) });
}

function clearCart(table: string) {
  setCart({ table, lines: [] });
}

/* ── Table session: shared, refreshed from the server ── */

let view: SessionView | null = null;
let viewTable: string | undefined;
const viewListeners = new Set<() => void>();
let inflight: Promise<void> | null = null;

function publish(next: SessionView) {
  if (next.table && visitEnded(next.table)) return; // a late reply after leaving
  const s = next.session;
  if (next.table && (s?.status === 'paid' || s?.status === 'closed')) {
    // Paid in the app, or settled at the counter: keep the bill on this phone, leave the table, open /thanks.
    disconnect();
    socketTable = '';
    setNotice('');
    clearCart(next.table);
    try { localStorage.removeItem(KEY_STORE + next.table); } catch { /* private mode */ }
    view = null;
    finishVisit(next.table, s, next.mode === 'mock');
    viewListeners.forEach(l => l());
    return;
  }
  if (next.table && s?.kots.length) rememberVisit(next.table, s.openedAt);
  view = next;
  viewListeners.forEach(l => l());
  if (next.table && next.enabled && next.live) connect(next.table, next.live);
}

/* ── Table code from the QR (?table=11&k=…), kept on this phone for the visit ── */

const KEY_STORE = 'skypark.tablekey.';
function tableCode(table: string): string | undefined {
  try {
    const params = new URLSearchParams(location.search);
    const fromUrl = params.get('table') === table ? params.get('k') : null;
    if (fromUrl && /^[a-f0-9]{6,20}$/.test(fromUrl)) {
      localStorage.setItem(KEY_STORE + table, fromUrl);
      return fromUrl;
    }
    return localStorage.getItem(KEY_STORE + table) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Every order call says which table and carries its QR code. */
function withCode<T extends object>(table: string, body: T): T & { table: string; k?: string } {
  return { ...body, table, k: tableCode(table) };
}

/* ── What changed since the last look (shown on the bar for a moment) ── */

let notice = '';
const noticeListeners = new Set<() => void>();
let noticeTimer: ReturnType<typeof setTimeout> | undefined;
function setNotice(text: string) {
  notice = text;
  noticeListeners.forEach(l => l());
  clearTimeout(noticeTimer);
  if (text) noticeTimer = setTimeout(() => setNotice(''), 5000);
}
function useNotice(): string {
  return useSyncExternalStore(l => { noticeListeners.add(l); return () => noticeListeners.delete(l); }, () => notice, () => '');
}

function describeChange(before: SessionView | null, after: SessionView): string {
  // A different visit to the table (new openedAt) counts as starting from nothing.
  const was = before && before.table === after.table && before.session?.openedAt === after.session?.openedAt ? before.session : undefined;
  const now = after.session;
  if (!now) return '';
  if (now.status === 'billed' && was?.status !== 'billed') return 'Your bill is ready';
  if (now.status === 'bill_requested' && was?.status !== 'bill_requested') return 'Bill requested — no more app orders';
  const added = now.kots.length - (was?.kots.length ?? 0);
  if (added > 0) {
    const items = now.kots.slice(-added).flatMap(k => k.items).reduce((n, i) => n + i.quantity, 0);
    return `New round added · ${items} item${items === 1 ? '' : 's'}`;
  }
  const accepted = now.kots.filter(k => k.status === 'accepted').length - (was?.kots.filter(k => k.status === 'accepted').length ?? 0);
  if (accepted > 0) return 'Kitchen accepted your order';
  return '';
}

function refresh(table: string, fromLive = false): Promise<void> {
  // A live notice during a read still gets its own read (and its highlight).
  if (inflight && viewTable === table) return fromLive ? inflight.then(() => refresh(table, true)) : inflight;
  if (visitEnded(table)) return Promise.resolve();
  viewTable = table;
  const k = tableCode(table);
  const v = currentVisit(table);
  inflight = fetch(`/api/orders?table=${encodeURIComponent(table)}${k ? `&k=${k}` : ''}${v ? `&v=${encodeURIComponent(v)}` : ''}`, { cache: 'no-store' })
    .then(r => r.json())
    .then((next: SessionView) => {
      const change = fromLive ? describeChange(view, next) : '';
      if (change) setNotice(change);
      publish(next);
    })
    .catch(() => undefined)
    .finally(() => { inflight = null; });
  return inflight;
}

/* ── Live updates: one WebSocket to AppSync Events while the page is open ── */

let socket: WebSocket | null = null;
let socketChannel = '';
let socketTable = '';
let retry = 0;
let retryTimer: ReturnType<typeof setTimeout> | undefined;

const b64url = (text: string) => btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function disconnect() {
  clearTimeout(retryTimer);
  const s = socket;
  socket = null;
  socketChannel = '';
  if (s) { s.onclose = null; s.close(); }
}

function connect(table: string, live: NonNullable<SessionView['live']>) {
  if (socket && socketChannel === live.channel) return;
  disconnect();
  socketChannel = live.channel;
  socketTable = table;
  const auth = { host: live.host, 'x-api-key': live.key };
  const ws = new WebSocket(live.url, ['aws-appsync-event-ws', `header-${b64url(JSON.stringify(auth))}`]);
  socket = ws;
  let alive: ReturnType<typeof setTimeout> | undefined;
  let timeoutMs = 300_000;
  const watchdog = () => { clearTimeout(alive); alive = setTimeout(() => ws.close(), timeoutMs); };
  ws.onopen = () => ws.send(JSON.stringify({ type: 'connection_init' }));
  ws.onmessage = event => {
    let msg: { type?: string; connectionTimeoutMs?: number };
    try { msg = JSON.parse(String(event.data)); } catch { return; }
    if (msg.type === 'connection_ack') {
      timeoutMs = msg.connectionTimeoutMs ?? timeoutMs;
      watchdog();
      ws.send(JSON.stringify({ type: 'subscribe', id: `t${Date.now()}`, channel: live.channel, authorization: auth }));
    } else if (msg.type === 'subscribe_success') {
      retry = 0;
      void refresh(table); // catch anything missed while connecting
    } else if (msg.type === 'ka') {
      watchdog();
    } else if (msg.type === 'data') {
      watchdog();
      console.debug('[live] table changed');
      void refresh(table, true);
    }
  };
  ws.onclose = () => {
    clearTimeout(alive);
    if (socket !== ws) return;
    socket = null;
    socketChannel = '';
    if (document.hidden) return; // reconnects when the page is looked at again
    retry = Math.min(retry + 1, 6);
    retryTimer = setTimeout(() => { if (view?.live && view.table === table) connect(table, view.live); }, 1000 * 2 ** retry);
  };
}

// Back on screen: re-read once and make sure the line is open (phones drop sockets when asleep).
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !socketTable) return;
    void refresh(socketTable).then(() => { if (view?.live && view.table === socketTable) connect(socketTable, view.live); });
  });
}

export function useTableSession(table?: string): SessionView | null {
  const current = useSyncExternalStore(
    listener => { viewListeners.add(listener); return () => viewListeners.delete(listener); },
    () => view,
    () => null,
  );
  useEffect(() => {
    if (table) void refresh(table);
  }, [table]);
  return table && current?.table === table ? current : null;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open(): void; on(event: string, cb: (event: { error?: { description?: string } }) => void): void };
  }
}

let checkoutScript: Promise<void> | null = null;
function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  checkoutScript ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve();
    script.onerror = () => { checkoutScript = null; reject(new Error('Could not load the payment page. Check your connection.')); };
    document.head.appendChild(script);
  });
  return checkoutScript;
}

function rupees(value: number) {
  const whole = Number.isInteger(value);
  return `₹${value.toLocaleString('en-IN', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/* ── Add button: on cards and the dish page ── */

export function AddToCart({
  table,
  item,
  size = 'small',
}: {
  table?: string;
  item: { id: string; name: string; price: number; diet: string; inStock: boolean };
  size?: 'small' | 'large';
}) {
  const session = useTableSession(table);
  const lines = useCart(table);
  if (!table || !session?.enabled || !item.inStock) return null;

  const quantity = lines.find(l => l.id === item.id)?.quantity ?? 0;
  const base = { id: item.id, name: item.name, price: item.price, diet: item.diet };

  if (quantity === 0) {
    return (
      <button
        type="button"
        className={`add add--${size}`}
        onClick={() => changeQty(table, base, 1)}
        aria-label={`Add ${item.name} to your order`}
      >
        {size === 'large' ? 'Add to order' : 'Add'}
        <span aria-hidden="true">+</span>
      </button>
    );
  }
  return (
    <div className={`qty qty--${size}`} role="group" aria-label={`${item.name} quantity`}>
      <button type="button" onClick={() => changeQty(table, base, -1)} aria-label={`One less ${item.name}`}>−</button>
      <span aria-live="polite">{quantity}</span>
      <button type="button" onClick={() => changeQty(table, base, 1)} aria-label={`One more ${item.name}`}>+</button>
    </div>
  );
}

/* ── Bottom bar + order sheet ── */

/** Splitting the bill between phones: off for now (the server still accepts part payments). */
const SPLIT_BILLS = false;

const KOT_LABEL: Record<string, string> = {
  sending: 'Sending…',
  sent: 'Waiting for the kitchen',
  accepted: 'Accepted — being prepared',
  rejected: 'Not accepted',
  cancelled: 'Cancelled',
  failed: 'Did not reach the kitchen',
};

export function OrderBar({ table }: { table?: string }) {
  const session = useTableSession(table);
  const lines = useCart(table);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [split, setSplit] = useState(1);
  const [confirming, setConfirming] = useState(false);
  const [showBill, setShowBill] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const hideForCheckout = useRef(false);

  const kots = session?.session?.kots ?? [];
  const pending = kots.some(k => k.status === 'sent' || k.status === 'sending') || session?.session?.status === 'bill_requested';

  // Updates arrive live. Test mode only: its pretend kitchen answers when the
  // table is read, so the phone waiting on it checks back.
  const mock = session?.mode === 'mock';
  useEffect(() => {
    if (!table || !mock || !pending) return;
    const timer = setInterval(() => { if (!document.hidden) void refresh(table); }, 6000);
    return () => clearInterval(timer);
  }, [table, mock, pending]);
  const flash = useNotice();

  useEffect(() => {
    if (open) dialogRef.current?.showModal();
  }, [open]);

  const close = useCallback(() => {
    if (hideForCheckout.current) return;
    dialogRef.current?.close();
    setConfirming(false);
    setShowBill(false);
    setOpen(false);
    setError('');
  }, []);

  if (!table || !session?.enabled) return null;

  const count = lines.reduce((n, l) => n + l.quantity, 0);
  const total = lines.reduce((n, l) => n + l.quantity * l.price, 0);
  const s = session.session;
  const live = kots.filter(k => k.status !== 'cancelled' && k.status !== 'rejected' && k.status !== 'failed');
  const ordered = live.flatMap(k => k.items).reduce((n, i) => n + i.price * i.quantity, 0);
  const canOrder = !s || s.status === 'open';

  async function send() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(withCode(table!, {
          lines: lines.map(l => ({ id: l.id, quantity: l.quantity, notes: l.notes })),
          customer: { name, mobile },
        })),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Could not send your order.');
      publish(data as SessionView);
      clearCart(table!);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function askBill() {
    setConfirming(false);
    let payNow = false;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/orders/bill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(withCode(table!, {})),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Could not ask for the bill.');
      publish(data as SessionView);
      // The bill is ready straight away (test mode, or a fast till): go to payment.
      payNow = (data as SessionView).session?.status === 'billed' && (data as SessionView).pay === 'razorpay';
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
    if (payNow) await pay();
  }

  async function pay(amount?: number) {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/payments/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(withCode(table!, { amount })),
      });
      const start = await response.json();
      if (!response.ok) throw new Error(start.error ?? 'Could not start the payment.');

      if (start.kind === 'simulate') {
        // Test mode: the Pay button was the confirmation.
        const done = await fetch('/api/payments/simulate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(withCode(table!, { amount })),
        });
        const data = await done.json();
        if (!done.ok) throw new Error(data.error ?? 'Payment failed.');
        publish(data as SessionView);
        return;
      }

      await loadCheckout();
      // Razorpay opens its own window; a modal <dialog> sits in the top layer
      // above it, so step the sheet aside while paying and bring it back after.
      hideForCheckout.current = true;
      dialogRef.current?.close();
      await new Promise<void>((resolve, reject) => {
        const checkout = new window.Razorpay!({
          key: start.keyId,
          order_id: start.orderId,
          amount: start.amount,
          currency: 'INR',
          name: 'Skypark Cafe',
          description: `Table ${table} bill`,
          theme: { color: '#F26B1D' },
          prefill: { name: name || undefined, contact: mobile || undefined },
          handler: async (result: Record<string, string>) => {
            try {
              const done = await fetch('/api/payments/confirm', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(withCode(table!, result)),
              });
              const data = await done.json();
              if (!done.ok) throw new Error(data.error ?? 'Could not confirm the payment.');
              publish(data as SessionView);
              resolve();
            } catch (e) {
              reject(e);
            }
          },
          modal: { ondismiss: () => resolve() },
        });
        checkout.on('payment.failed', (event: { error?: { description?: string } }) => {
          setError(event.error?.description ?? 'The payment did not go through. You have not been charged.');
        });
        checkout.open();
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (hideForCheckout.current) {
        hideForCheckout.current = false;
        dialogRef.current?.showModal();
      }
    }
  }

  async function newTable() {
    const response = await fetch('/api/orders/close', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(withCode(table!, {})),
    });
    if (response.ok) publish(await response.json());
  }

  if (count === 0 && kots.length === 0) return null;

  return (
    <>
      <button type="button" className={`orderbar${flash ? ' orderbar--flash' : ''}`} onClick={() => setOpen(true)}>
        <FoodIcon name="cloche" size={30} className="orderbar__icon" />
        {flash ? (
          <>
            <span className="orderbar__label" role="status">{flash}</span>
            <span className="orderbar__total">View</span>
          </>
        ) : count > 0 ? (
          <>
            <span className="orderbar__label">View order · {count} item{count > 1 ? 's' : ''}</span>
            <span className="orderbar__total">{rupees(total)}</span>
          </>
        ) : (
          <>
            <span className="orderbar__label">
              {s?.status === 'billed' ? 'Your bill is ready — pay now' : s?.status === 'bill_requested' ? 'Bill requested' : `Table ${table} · ${live.length} order${live.length === 1 ? '' : 's'}`}
            </span>
            <span className="orderbar__total">{pending ? 'Updating…' : 'View'}</span>
          </>
        )}
      </button>

      {open ? (
        <dialog
          ref={dialogRef}
          className="chat order"
          aria-labelledby="order-title"
          onClose={close}
          onClick={event => { if (event.target === dialogRef.current) close(); }}
        >
          <div className="chat__sheet">
            <header className="chat__head">
              <div>
                <h2 id="order-title" className="chat__title">Table {table}</h2>
                <p className="chat__sub">
                  {session.mode === 'mock' ? 'Test mode — orders are not sent to the kitchen' : 'Orders go straight to our kitchen'}
                </p>
              </div>
              <button type="button" className="ar-dialog__close" onClick={close} aria-label="Close">×</button>
            </header>

            <div className="order__body">
              {lines.length ? (
                <section>
                  <h3 className="order__h">New order</h3>
                  <ul className="order__lines">
                    {lines.map(line => (
                      <li key={line.id} className="order__line">
                        <div className="order__row">
                          <span className={`diet diet--${line.diet}`} aria-hidden="true" />
                          <span className="order__name">{line.name}</span>
                          <div className="qty qty--small">
                            <button type="button" onClick={() => changeQty(table, line, -1)} aria-label={`One less ${line.name}`}>−</button>
                            <span>{line.quantity}</span>
                            <button type="button" onClick={() => changeQty(table, line, 1)} aria-label={`One more ${line.name}`}>+</button>
                          </div>
                          <span className="order__price">{rupees(line.price * line.quantity)}</span>
                        </div>
                        <input
                          className="order__note"
                          placeholder="Add a note (less spicy, no onion…)"
                          maxLength={140}
                          value={line.notes ?? ''}
                          onChange={e => setNotes(table, line.id, e.target.value)}
                          aria-label={`Note for ${line.name}`}
                        />
                      </li>
                    ))}
                  </ul>

                  {kots.length === 0 ? (
                    <div className="order__who">
                      <input placeholder="Your name (optional)" autoComplete="name" maxLength={40} value={name} onChange={e => setName(e.target.value)} aria-label="Your name" />
                      <input placeholder="Mobile (optional)" type="tel" autoComplete="tel-national" inputMode="numeric" maxLength={10} value={mobile} onChange={e => setMobile(e.target.value.replace(/\D/g, ''))} aria-label="Mobile number" />
                    </div>
                  ) : null}

                  <p className="order__fine">Prices exclude taxes. Your bill comes from our till.</p>
                  {canOrder ? (
                    <button type="button" className="waiter__btn order__send" onClick={send} disabled={busy}>
                      {busy ? 'Sending…' : `Send to kitchen · ${rupees(total)}`}
                    </button>
                  ) : (
                    <p className="order__error">The bill has been requested, so please ask our staff to add anything else.</p>
                  )}
                </section>
              ) : null}

              {error ? <p className="order__error" role="alert">{error}</p> : null}

              {kots.length ? (
                <section>
                  <h3 className="order__h">Ordered at this table</h3>
                  <ol className="order__kots">
                    {kots.map((kot, n) => (
                      <li key={kot.id} className={`kot kot--${kot.status}`}>
                        <div className="kot__head">
                          <span>Round {n + 1}{kot.source === 'pos' ? ' · added by staff' : ''}</span>
                          <span className="kot__status">{KOT_LABEL[kot.status]}</span>
                        </div>
                        <ul>
                          {kot.items.map((item, i) => (
                            <li key={i}>{item.quantity} × {item.name}{item.notes ? <em> — {item.notes}</em> : null}</li>
                          ))}
                        </ul>
                        {kot.reason ? <p className="kot__reason">{kot.reason}</p> : null}
                      </li>
                    ))}
                  </ol>
                  {s?.status === 'open' && live.length ? (
                    <div className="order__billrow">
                      <span>Ordered so far: <strong>{rupees(ordered)}</strong> + taxes</span>
                      <button type="button" className="order__billbtn" onClick={() => setConfirming(true)} disabled={busy || confirming}>Get the bill &amp; pay</button>
                    </div>
                  ) : null}
                  {confirming && s?.status === 'open' ? (
                    <div className="order__confirm" role="alertdialog" aria-labelledby="bill-confirm-q">
                      <p id="bill-confirm-q"><strong>Ready for the bill?</strong> You won’t be able to add more from the app after this — ask our staff if you need anything else.</p>
                      <div className="order__confirm-btns">
                        <button type="button" className="order__billbtn" onClick={() => setConfirming(false)}>Not yet</button>
                        <button type="button" className="waiter__btn" onClick={askBill} disabled={busy}>{busy ? 'Asking…' : 'Get the bill'}</button>
                      </div>
                    </div>
                  ) : null}
                </section>
              ) : null}

              {s?.status === 'bill_requested' ? <p className="order__fine">Bill requested — it will appear here in a moment.</p> : null}

              {s?.bill ? (
                <section className="bill">
                  <h3 className="order__h">Your bill</h3>
                  <dl>
                    <div><dt>Items</dt><dd>{rupees(s.bill.itemTotal)}</dd></div>
                    {s.bill.discountTotal ? <div><dt>Discount</dt><dd>−{rupees(s.bill.discountTotal)}</dd></div> : null}
                    {s.bill.charges.map(c => <div key={c.type}><dt>{c.type}</dt><dd>{rupees(c.amount)}</dd></div>)}
                    {s.bill.taxes.map(t => <div key={t.type}><dt>{t.type}{t.percent ? ` ${t.percent}%` : ''}</dt><dd>{rupees(t.amount)}</dd></div>)}
                    <div className="bill__total"><dt>Total</dt><dd>{rupees(s.bill.total)}</dd></div>
                  </dl>
                  {(() => {
                    // Items on the till's bill that no app round has: added by staff on the POS or waiter app.
                    const left = new Map<string, number>();
                    for (const i of live.flatMap(k => k.items)) left.set(i.id, (left.get(i.id) ?? 0) + i.quantity);
                    const extra = (s.bill.items ?? []).flatMap(i => {
                      const have = left.get(i.id) ?? 0;
                      left.set(i.id, Math.max(0, have - i.quantity));
                      const q = i.quantity - Math.min(have, i.quantity);
                      return q > 0 ? [{ ...i, quantity: q }] : [];
                    });
                    return extra.length ? (
                      <div className="bill__staff">
                        <p className="order__fine">Also on your bill, added by staff:</p>
                        <ul>{extra.map(i => <li key={`${i.id}|${i.price}`}><span>{i.quantity} × {i.name}</span><span>{rupees(i.price * i.quantity)}</span></li>)}</ul>
                      </div>
                    ) : null;
                  })()}
                  <button type="button" className="order__billbtn" onClick={() => setShowBill(v => !v)} aria-expanded={showBill}>{showBill ? 'Hide full bill' : 'View full bill'}</button>
                  {showBill ? <Receipt table={table} bill={s.bill} items={s.bill.items?.length ? s.bill.items : live.flatMap(k => k.items)} /> : null}
                  {(() => {
                    const totalPaise = Math.round(s.bill.total * 100);
                    const paidPaise = (s.payments ?? []).filter(p => p.status === 'paid').reduce((n, p) => n + p.amount, 0);
                    const leftPaise = Math.max(0, totalPaise - paidPaise);
                    const sharePaise = SPLIT_BILLS && split > 1 ? Math.min(leftPaise, Math.ceil(totalPaise / split)) : leftPaise;
                    const paidCount = (s.payments ?? []).filter(p => p.status === 'paid').length;
                    if (session.pay === 'none') {
                      return <p className="order__fine">Pay at the counter or ask your server for the card machine.</p>;
                    }
                    return (
                      <>
                        {paidPaise > 0 ? (
                          <p className="bill__progress">
                            Paid so far {rupees(paidPaise / 100)} ({paidCount} payment{paidCount > 1 ? 's' : ''}) · <strong>Left to pay {rupees(leftPaise / 100)}</strong>
                          </p>
                        ) : null}
                        {SPLIT_BILLS ? <div className="split" role="group" aria-label="Split the bill">
                          <span className="split__label">Split between</span>
                          <div className="qty qty--small">
                            <button type="button" onClick={() => setSplit(n => Math.max(1, n - 1))} aria-label="Fewer people">−</button>
                            <span>{split}</span>
                            <button type="button" onClick={() => setSplit(n => Math.min(12, n + 1))} aria-label="More people">+</button>
                          </div>
                          <span className="split__label">{split === 1 ? 'person' : `people · ${rupees(Math.ceil(totalPaise / split) / 100)} each`}</span>
                        </div> : null}
                        <JoinBeforePayHint />
                        <button type="button" className="waiter__btn order__send" onClick={() => pay(sharePaise)} disabled={busy}>
                          {busy ? 'Opening payment…' : split > 1 && sharePaise < leftPaise ? `Pay my share · ${rupees(sharePaise / 100)}` : `Pay ${rupees(leftPaise / 100)}`}
                        </button>
                        {SPLIT_BILLS && split > 1 ? <p className="order__fine">Everyone opens this page on their own phone and pays their share. The table is settled once it adds up.</p> : null}
                        <p className="order__fine">UPI, cards and netbanking via Razorpay. Or pay at the counter.</p>
                      </>
                    );
                  })()}                </section>
              ) : null}

              {session.mode === 'mock' && s ? (
                <button type="button" className="chat__link" onClick={newTable}>Test mode: clear this table</button>
              ) : null}
            </div>
          </div>
        </dialog>
      ) : null}
    </>
  );
}

/** The itemised bill, in our look (PetPooja's PDF is plain); prints on its own. */
export function Receipt({ table, bill, items }: { table: string; bill: NonNullable<NonNullable<SessionView['session']>['bill']>; items: { name: string; quantity: number; price: number }[] }) {
  const rows = new Map<string, { name: string; quantity: number; price: number }>();
  for (const i of items) {
    const key = `${i.name}|${i.price}`;
    const row = rows.get(key);
    if (row) row.quantity += i.quantity; else rows.set(key, { ...i });
  }
  const taxed = bill.itemTotal - bill.discountTotal + bill.charges.reduce((n, c) => n + c.amount, 0) + bill.taxes.reduce((n, t) => n + t.amount, 0);
  const roundOff = Math.round((bill.total - taxed) * 100) / 100;
  const when = new Date(bill.receivedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  return (
    <div className="receipt">
      <header className="receipt__head">
        <img src="/brand/skypark-wordmark-white.svg" alt="Skypark Cafe" className="receipt__logo" />
        <p className="receipt__biz">{business.legalName}<br />{fullAddress()}{business.gstin ? <><br />GSTIN {business.gstin}</> : null}</p>
      </header>
      <div className="receipt__meta">
        <span>Bill no. <strong>{bill.invoiceId}</strong></span>
        <span>Table {table}</span>
        <span>{when}</span>
      </div>
      <table className="receipt__items">
        <thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead>
        <tbody>
          {[...rows.values()].map(r => (
            <tr key={`${r.name}|${r.price}`}><td>{r.name}</td><td>{r.quantity}</td><td>{r.price.toFixed(2)}</td><td>{(r.price * r.quantity).toFixed(2)}</td></tr>
          ))}
        </tbody>
      </table>
      <dl className="receipt__sum">
        <div><dt>Sub total</dt><dd>{rupees(bill.itemTotal)}</dd></div>
        {bill.discountTotal ? <div><dt>Discount</dt><dd>−{rupees(bill.discountTotal)}</dd></div> : null}
        {bill.charges.map(c => <div key={c.type}><dt>{c.type}</dt><dd>{rupees(c.amount)}</dd></div>)}
        {bill.taxes.map(t => <div key={t.type}><dt>{t.type}{t.percent ? ` @ ${t.percent}%` : ''}</dt><dd>{rupees(t.amount)}</dd></div>)}
        {roundOff ? <div><dt>Round off</dt><dd>{roundOff > 0 ? '+' : '−'}{rupees(Math.abs(roundOff))}</dd></div> : null}
        <div className="receipt__total"><dt>Total</dt><dd>{rupees(bill.total)}</dd></div>
      </dl>
      <p className="receipt__thanks">Thank you for visiting Skypark!</p>
      <div className="receipt__actions">
        <button type="button" className="order__billbtn" onClick={() => window.print()}>Save or print</button>
        {bill.url ? <a className="receipt__pdf" href={bill.url} target="_blank" rel="noreferrer">Till copy (PDF)</a> : null}
      </div>
    </div>
  );
}
