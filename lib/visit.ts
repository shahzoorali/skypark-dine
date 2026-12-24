import { useSyncExternalStore } from 'react';
import type { Bill, SessionView } from '@/lib/orders/types';

/**
 * This phone's side of a table visit (browser only).
 *
 * - The visit it is part of (table + when it opened), so the server can still
 *   show it as paid after the till has closed the table (~25 s after payment).
 * - Its past orders: the last bills, kept on the phone only.
 * - "Ended": once paid, this tab no longer opens the table. Scanning the QR
 *   loads the page afresh, which clears it.
 */

export interface PastOrder {
  /** When the table visit opened; unique per visit on a phone. */
  id: string;
  table: string;
  paidAt: string;
  /** Rupees for the whole table: paid in the app, or the bill total when settled at the counter. */
  paid: number;
  counter?: boolean;
  test?: boolean;
  bill: Bill;
  items: { name: string; quantity: number; price: number }[];
}

const VISIT = 'skypark.visit';
const PAST = 'skypark.pastorders';
const ENDED = 'skypark.ended';
const KEEP = 3;
/** Sent on window when this phone's bill is paid; VisitGuard opens /thanks. */
export const FINISHED = 'skypark:finished';

let endedTable: string | null = null;

if (typeof window !== 'undefined') {
  try {
    // A scan (or typed address) is a fresh load of a table link, started after
    // the visit ended. Reload and Back are not, nor is an older page restored.
    const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const ended = JSON.parse(sessionStorage.getItem(ENDED) ?? 'null') as { table: string; at: number } | null;
    const scanned = entry?.type === 'navigate' && new URLSearchParams(location.search).has('table');
    if (ended && scanned && performance.timeOrigin > ended.at) sessionStorage.removeItem(ENDED);
    else endedTable = ended?.table ?? null;
    // Back can restore a frozen table page from before paying, and its storage
    // is just as old: load it again so it sees that the visit has ended.
    window.addEventListener('pageshow', event => {
      if (event.persisted && new URLSearchParams(location.search).has('table')) location.reload();
    });
  } catch { /* storage blocked */ }
}

export const visitEnded = (table: string) => endedTable === table;

let thanksDue = false;
/** True once after paying: the thank-you page still has to be opened. */
export function takeThanks(): boolean {
  const due = thanksDue;
  thanksDue = false;
  return due;
}

/** The visit this phone is part of at this table, if any. */
export function currentVisit(table: string): string | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(VISIT) ?? 'null') as { table: string; openedAt: string } | null;
    return saved?.table === table ? saved.openedAt : undefined;
  } catch {
    return undefined;
  }
}

export function rememberVisit(table: string, openedAt: string) {
  if (currentVisit(table) === openedAt) return;
  try { localStorage.setItem(VISIT, JSON.stringify({ table, openedAt })); } catch { /* private mode */ }
}

/* ── The table this tab is at: pages like the loyalty card have no ?table= ── */

const ACTIVE = 'skypark.table';
const ACTIVE_MS = 6 * 60 * 60 * 1000;

export function rememberTable(table: string) {
  try { sessionStorage.setItem(ACTIVE, JSON.stringify({ table, at: Date.now() })); } catch { /* private mode */ }
}

/** The table to come back to, until its bill is paid (or 6 hours pass). */
export function activeTable(): string | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(ACTIVE) ?? 'null') as { table: string; at: number } | null;
    return saved && Date.now() - saved.at < ACTIVE_MS && !visitEnded(saved.table) ? saved.table : undefined;
  } catch {
    return undefined;
  }
}

/* ── Loyalty after paying: this phone's private code, sent with its payments ── */

const CLAIM = 'skypark.claim';
const CLAIM_DUE = 'skypark.claimdue';
const CLAIM_MS = 12 * 60 * 60 * 1000;

let dueBefore: string | null = null;

/** Sent when paying. Proves later that this phone made the payment. */
export function claimForPayment(): string | undefined {
  try {
    let code = localStorage.getItem(CLAIM);
    if (!code) {
      code = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(CLAIM, code);
    }
    return code;
  } catch {
    return undefined; // storage blocked: this bill can't be added later
  }
}

/** This phone's payment has started, so it may have something to claim. */
export function claimStarted() {
  try {
    dueBefore = localStorage.getItem(CLAIM_DUE);
    localStorage.setItem(CLAIM_DUE, String(Date.now()));
  } catch { /* storage blocked */ }
}

/** It wasn't completed: back to how it was, so an earlier paid bill can still be claimed. */
export function claimDropped() {
  try {
    if (dueBefore) localStorage.setItem(CLAIM_DUE, dueBefore);
    else localStorage.removeItem(CLAIM_DUE);
  } catch { /* storage blocked */ }
}

/** The code, while a payment from the last 12 hours may still go on a card. */
export function claimDue(): string | undefined {
  try {
    return Date.now() - Number(localStorage.getItem(CLAIM_DUE)) < CLAIM_MS ? localStorage.getItem(CLAIM) ?? undefined : undefined;
  } catch {
    return undefined;
  }
}

export function claimDone() {
  try { localStorage.removeItem(CLAIM_DUE); } catch { /* storage blocked */ }
}

/** The bill is paid or settled: keep it as a past order and leave the table. */
export function finishVisit(table: string, session: NonNullable<SessionView['session']>, test: boolean) {
  const paid = (session.payments ?? []).filter(p => p.status === 'paid');
  const counter = session.status === 'closed';
  if (session.bill) {
    const items = session.bill.items?.length
      ? session.bill.items
      : session.kots.filter(k => k.status === 'accepted' || k.status === 'sent').flatMap(k => k.items);
    const order: PastOrder = {
      id: session.openedAt,
      table,
      paidAt: (counter ? session.closedAt : paid.at(-1)?.paidAt) ?? new Date().toISOString(),
      paid: counter ? session.bill.total : paid.reduce((n, p) => n + p.amount, 0) / 100,
      counter: counter || undefined,
      test: test || undefined,
      bill: session.bill,
      items: items.map(({ name, quantity, price }) => ({ name, quantity, price })),
    };
    save([order, ...read().filter(o => o.id !== order.id)].slice(0, KEEP));
  }
  endedTable = table;
  try { sessionStorage.setItem(ENDED, JSON.stringify({ table, at: Date.now() })); } catch { /* private mode */ }
  try { localStorage.removeItem(VISIT); } catch { /* private mode */ }
  try { sessionStorage.removeItem(ACTIVE); } catch { /* private mode */ }
  thanksDue = true;
  window.dispatchEvent(new Event(FINISHED));
}

/* ── Past orders on this phone ── */

const NONE: PastOrder[] = [];
let past: PastOrder[] | null = null;
const listeners = new Set<() => void>();

function read(): PastOrder[] {
  if (past) return past;
  try {
    const saved = JSON.parse(localStorage.getItem(PAST) ?? '[]') as PastOrder[];
    past = Array.isArray(saved) ? saved.filter(o => o?.id && o.bill && Array.isArray(o.items)).slice(0, KEEP) : NONE;
  } catch {
    past = NONE;
  }
  return past;
}

function save(next: PastOrder[]) {
  past = next;
  try { localStorage.setItem(PAST, JSON.stringify(next)); } catch { /* private mode: kept until the page closes */ }
  listeners.forEach(l => l());
}

export function clearPastOrders() {
  save([]);
  try { localStorage.removeItem(PAST); } catch { /* private mode */ }
}

/** Newest first. Null while the page is still loading. */
export function usePastOrders(): PastOrder[] | null {
  return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, read, () => null);
}
