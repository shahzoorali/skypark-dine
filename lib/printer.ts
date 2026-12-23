import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { readDoc, updateDoc } from '@/lib/docStore';
import { printerLiveConfig } from '@/lib/live';
import { allSessions } from '@/lib/orders/store';
import type { TableSession } from '@/lib/orders/types';
import { isTest } from '@/lib/owner/orders';

/**
 * "PAID ONLINE" slips at the billing counter.
 *
 * A small Windows program on the POS computer (printer-app/) asks for slips at
 * /api/printer/sync. It always calls us, so the cafe needs no fixed address.
 * Slips are worked out from the paid tables each time it asks, rather than
 * queued when the payment lands, so one can't be lost between two writes.
 */
const DOC = 'printer';
/** The version offered on /owner/printer. Keep in step with VERSION in printer-app/Program.cs. */
export const PRINTER_APP = { version: '1.0.0', file: '/downloads/SkyparkPrinter.exe' };

const CODE_MS = 10 * 60_000;
const CODE_TRIES = 10;
const RESEND_MS = 2 * 60_000; // sent, but the program never said how it went
const RETRY_MS = 60_000;
const MAX_TRIES = 10;
const TOO_OLD_MS = 12 * 3600_000; // paid tables stay in the shared document this long
const KEEP = 60;
const SEEN_EVERY_MS = 60_000;
export const ONLINE_MS = 150_000;

/** One line of a slip; the program lays it out for the paper width. */
export type Line = { text: string; center?: boolean; bold?: boolean; big?: boolean } | { left: string; right: string; bold?: boolean } | { rule: true };

export interface Slip {
  id: string;
  /** Goes up with each reprint; the program prints each id + rev once. */
  rev: number;
  kind: 'paid' | 'settle' | 'test';
  table?: string;
  sessionId?: string;
  amount?: number;
  lines: Line[];
  /** 'queued': in Windows' own print queue, which prints it once the printer is on and has paper. */
  state: 'waiting' | 'sent' | 'queued' | 'printed' | 'failed';
  createdAt: string;
  sentAt?: string;
  printedAt?: string;
  tries: number;
  /** Why it failed, or what Windows says about a slip still in its queue. */
  note?: string;
}

export interface PrinterDevice { tokenHash: string; pc: string; printer: string; version: string; pairedAt: string; pairedBy: string; seenAt: string }
interface PrinterDoc { pair?: { hash: string; until: number; tries: number; by: string }; device?: PrinterDevice; slips: Slip[] }

const empty = (): PrinterDoc => ({ slips: [] });
const sha = (v: string) => createHash('sha256').update(v).digest('hex');
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '');

/* ── Connecting the program ── */

export async function newPairCode(by: string): Promise<{ code: string; until: number }> {
  const code = String(randomInt(0, 1e8)).padStart(8, '0');
  const until = Date.now() + CODE_MS;
  await updateDoc(DOC, empty, d => { d.pair = { hash: sha(code), until, tries: 0, by }; });
  return { code, until };
}

/** Swaps a code from the admin for a token. The new computer takes over from the old one. */
export async function pairPrinter(given: unknown, pc: unknown, version: unknown): Promise<string | undefined> {
  const code = typeof given === 'string' ? given.replace(/\D/g, '') : '';
  const token = randomBytes(32).toString('hex');
  const ok = await updateDoc(DOC, empty, d => {
    const p = d.pair;
    if (!p || p.until < Date.now() || p.tries >= CODE_TRIES) return false;
    p.tries++;
    if (!same(p.hash, sha(code))) return false;
    delete d.pair;
    const now = new Date().toISOString();
    d.device = { tokenHash: sha(token), pc: text(pc, 60) || 'POS computer', printer: '', version: text(version, 20), pairedAt: now, pairedBy: p.by, seenAt: now };
    return true;
  });
  return ok ? token : undefined;
}

export async function disconnectPrinter(): Promise<boolean> {
  return updateDoc(DOC, empty, d => { const had = Boolean(d.device); delete d.device; delete d.pair; return had; });
}

/* ── Slips ── */

const IST = 'Asia/Kolkata';
const stamp = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: IST, day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
const rs = (paise: number) => `Rs ${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function paidLines(s: TableSession): Line[] {
  const paid = (s.payments ?? []).filter(p => p.status === 'paid');
  const sum = paid.reduce((n, p) => n + p.amount, 0);
  const last = lastPaid(s);
  const over = sum - Math.round(s.bill!.total * 100);
  return [
    { text: 'SKYPARK CAFE', center: true, bold: true },
    { text: 'PAID ONLINE', center: true, bold: true, big: true },
    { rule: true },
    { left: `Table ${s.table}`, right: `Bill ${s.bill!.invoiceId}`, bold: true },
    { left: 'Amount paid', right: rs(sum), bold: true },
    { left: 'Paid at', right: stamp(last) },
    ...paid.flatMap((p): Line[] => (p.paymentId ? [{ left: 'Razorpay', right: p.paymentId }] : [])),
    ...(over >= 100 ? [{ rule: true } as Line, { text: `PAID ${rs(over)} TOO MUCH. REFUND IN RAZORPAY.`, bold: true }] : []),
    ...(s.closedAt && last > s.closedAt ? [{ rule: true } as Line, { text: 'TABLE WAS ALREADY CLOSED ON THE POS. CHECK THE GUEST HAS NOT PAID TWICE.', bold: true }] : []),
    { rule: true },
    { text: 'For staff. Not a tax invoice.', center: true },
  ];
}

const settleLines = (s: TableSession): Line[] => [
  { text: 'SETTLE ON POS BY HAND', center: true, bold: true, big: true },
  { rule: true },
  { left: `Table ${s.table}`, right: `Bill ${s.bill!.invoiceId}`, bold: true },
  { left: 'Bill total', right: rs(Math.round(s.bill!.total * 100)), bold: true },
  { rule: true },
  { text: 'The guest has paid online, but PetPooja did not accept it from the app. Please settle this bill on the POS. Do not take payment again.' },
];

const lastPaid = (s: TableSession) => (s.payments ?? []).filter(p => p.status === 'paid').map(p => p.paidAt ?? '').sort().at(-1) ?? '';

/** Slips the paid tables need that don't exist yet. Real orders only, and only payments since the printer was connected. */
export function missingSlips(sessions: TableSession[], have: Slip[], since: string, now = Date.now()): Slip[] {
  const known = new Set(have.map(s => s.id));
  const out: Slip[] = [];
  const add = (s: TableSession, kind: 'paid' | 'settle', lines: Line[]) => {
    const id = `${s.id}-${kind}`;
    if (!known.has(id)) out.push({ id, rev: 1, kind, table: s.table, sessionId: s.id, amount: Math.round(s.bill!.total * 100), lines, state: 'waiting', createdAt: new Date(now).toISOString(), tries: 0 });
  };
  for (const s of sessions) {
    if (!s.bill || isTest(s) || s.mode !== 'live') continue;
    const last = lastPaid(s);
    if (!last || last < since || now - Date.parse(last) > TOO_OLD_MS) continue;
    const paid = s.payments!.filter(p => p.status === 'paid').reduce((n, p) => n + p.amount, 0);
    if (Math.round(s.bill.total * 100) - paid >= 100) continue;
    add(s, 'paid', paidLines(s));
    // No answer a minute on (the server stopped half-way) counts as not told.
    if (s.settleError || (!s.settled && s.status === 'paid' && now - Date.parse(last) > 60_000)) add(s, 'settle', settleLines(s));
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

const due = (s: Slip, now: number) =>
  s.state === 'waiting'
  || (s.state === 'sent' && now - Date.parse(s.sentAt!) > RESEND_MS)
  || (s.state === 'failed' && s.tries < MAX_TRIES && now - Date.parse(s.sentAt ?? s.createdAt) > RETRY_MS && now - Date.parse(s.createdAt) < TOO_OLD_MS);

/** Newest first. Everything younger than the paid tables must stay, or it would print again. */
function trim(slips: Slip[]): Slip[] {
  return [...slips].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).filter((s, i) => i < KEEP || Date.now() - Date.parse(s.createdAt) < 2 * TOO_OLD_MS);
}

export interface SyncResult { id: string; rev: number; ok: boolean; queued?: boolean; note?: string }

/** The program's one call: says how the last slips went, gets the next. Undefined if its token is no longer valid. */
export async function syncPrinter(token: string, input: { printer?: unknown; version?: unknown; done?: unknown }) {
  const known = await readDoc(DOC, empty);
  if (!token || !known.device || !same(known.device.tokenHash, sha(token))) return undefined;
  const sessions = await allSessions();
  const done = (Array.isArray(input.done) ? (input.done as SyncResult[]) : []).slice(0, 50).filter(r => r && typeof r.id === 'string');
  const printer = text(input.printer, 120), version = text(input.version, 20);
  const live = printerLiveConfig();

  const now = Date.now();
  const quiet = !done.length && known.device.printer === printer && known.device.version === version
    && now - Date.parse(known.device.seenAt) < SEEN_EVERY_MS
    && !known.slips.some(s => due(s, now)) && !missingSlips(sessions, known.slips, known.device.pairedAt, now).length;

  let jobs: Slip[] = [];
  if (!quiet) {
    const got = await updateDoc(DOC, empty, d => {
      if (!d.device || !same(d.device.tokenHash, sha(token))) return undefined;
      const at = new Date(now).toISOString();
      Object.assign(d.device, { printer, version, seenAt: at });
      for (const r of done) {
        const s = d.slips.find(x => x.id === r.id && x.rev === r.rev);
        if (!s || s.state === 'printed') continue;
        s.state = r.ok ? 'printed' : r.queued ? 'queued' : 'failed';
        s.note = text(r.note, 160) || undefined;
        if (r.ok) s.printedAt = at;
      }
      d.slips.push(...missingSlips(sessions, d.slips, d.device.pairedAt, now));
      // No printer chosen yet: keep them waiting.
      const next = printer ? d.slips.filter(s => due(s, now)).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, 10) : [];
      for (const s of next) { s.state = 'sent'; s.sentAt = at; s.tries++; }
      d.slips = trim(d.slips);
      return structuredClone(next);
    });
    if (!got) return undefined;
    jobs = got;
  }
  return {
    jobs: jobs.map(({ id, rev, kind, table, lines }) => ({ id, rev, kind, table, lines: rev > 1 ? [{ text: 'COPY. NOT A NEW PAYMENT.', center: true, bold: true } as Line, ...lines] : lines })),
    live,
    every: live ? 30 : 10,
  };
}

/* ── Admin ── */

export async function printerStatus() {
  const d = await readDoc(DOC, empty);
  const device = d.device ? { pc: d.device.pc, printer: d.device.printer, version: d.device.version, pairedAt: d.device.pairedAt, pairedBy: d.device.pairedBy, seenAt: d.device.seenAt } : undefined;
  const online = Boolean(device && Date.now() - Date.parse(device.seenAt) < ONLINE_MS);
  // Payments the program has not asked about yet (it is off) count as waiting too.
  const notAsked = device ? missingSlips(await allSessions(), d.slips, device.pairedAt) : [];
  const slips = [...notAsked, ...d.slips].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const stuck = slips.filter(s => (s.state === 'failed' || s.state === 'queued' || (s.state !== 'printed' && !online)) && Date.now() - Date.parse(s.createdAt) < 2 * TOO_OLD_MS).length;
  return { device, online, slips, stuck };
}

export async function testSlip(by: string): Promise<boolean> {
  return updateDoc(DOC, empty, d => {
    if (!d.device) return false;
    const at = new Date().toISOString();
    d.slips.push({
      id: `test-${Date.now()}`, rev: 1, kind: 'test', state: 'waiting', createdAt: at, tries: 0,
      lines: [{ text: 'SKYPARK CAFE', center: true, bold: true }, { text: 'TEST SLIP', center: true, bold: true, big: true }, { rule: true }, { left: 'Sent from', right: 'Admin' }, { left: 'By', right: by.slice(0, 30) }, { left: 'At', right: stamp(at) }, { rule: true }, { text: 'Nothing was paid.', center: true }],
    });
    d.slips = trim(d.slips);
    return true;
  });
}

export async function reprintSlip(id: string): Promise<Slip | undefined> {
  return updateDoc(DOC, empty, d => {
    const s = d.slips.find(x => x.id === id);
    if (!s || !d.device) return undefined;
    // Never reached paper as far as we know: same slip again, not a "copy".
    if (s.state === 'printed' || s.state === 'queued') s.rev++;
    Object.assign(s, { state: 'waiting', tries: 0, note: undefined, sentAt: undefined, printedAt: undefined });
    return structuredClone(s);
  });
}
