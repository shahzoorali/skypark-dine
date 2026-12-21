import { listDocs, readDoc, updateDoc } from '@/lib/docStore';
import type { TableSession } from './types';
import { notifyTables } from '@/lib/live';

/**
 * Table sessions (DynamoDB on Amplify, ./data locally):
 * - `orders.json`: open tables, plus tables closed in the last 12 hours, in
 *   one document so the ordering flow can update them in one safe step.
 * - `order/<id>`: one record per finished table, moved out by
 *   `archiveClosed()` 12 h after closing (late till messages and payment
 *   webhooks still find them in the meantime). Keeps the shared document small.
 */
const DOC = 'orders.json';
const ARCHIVE_AFTER_MS = 12 * 60 * 60 * 1000;
const archiveKey = (id: string) => `order/${id.replace(/[^A-Za-z0-9_-]/g, '')}`;

/** Open and recently closed tables (the shared document). */
export async function allSessions(): Promise<TableSession[]> {
  return readDoc<TableSession[]>(DOC, () => []);
}

/** Every table ever: the shared document plus finished ones. Admin and stats only — it scans. */
export async function everySession(): Promise<TableSession[]> {
  const [current, archived] = await Promise.all([allSessions(), listDocs<TableSession>('order/')]);
  const byId = new Map<string, TableSession>();
  for (const s of archived) byId.set(s.id, s);
  for (const s of current) byId.set(s.id, s); // the shared copy is the newer one
  return [...byId.values()].sort((a, b) => b.openedAt.localeCompare(a.openedAt));
}

export async function sessionById(id: string): Promise<TableSession | undefined> {
  const current = (await allSessions()).find(s => s.id === id);
  if (current) return current;
  const archived = await readDoc<TableSession | null>(archiveKey(id), () => null);
  return archived?.id === id ? archived : undefined;
}

const byTable = (sessions: TableSession[]) => {
  const map = new Map<string, string>();
  for (const s of sessions) map.set(s.table, (map.get(s.table) ?? '') + JSON.stringify(s));
  return map;
};

/**
 * Read-modify-write; safe across server copies. Every change to a table goes
 * through here, so this is where phones at that table are told to re-read.
 */
export async function withSessions<T>(fn: (sessions: TableSession[]) => T | Promise<T>): Promise<T> {
  let before = new Map<string, string>();
  let after: TableSession[] = [];
  const result = await updateDoc<TableSession[], T>(DOC, () => [], async sessions => {
    before = byTable(sessions); // taken again if the write is retried
    const out = await fn(sessions);
    after = sessions;
    return out;
  });
  const now = byTable(after);
  const changed = [...new Set([...before.keys(), ...now.keys()])].filter(t => before.get(t) !== now.get(t));
  if (changed.length) await notifyTables(changed);
  return result;
}

export async function openSessionFor(table: string): Promise<TableSession | undefined> {
  return (await allSessions()).find(s => s.table === table && s.status !== 'closed');
}

let lastArchive = 0;

/**
 * Moves tables closed over 12 h ago into their own records. Each record is
 * written before it leaves the shared document, so nothing is lost if this
 * stops half-way (at worst a table sits in both, and the next run tidies up).
 * Runs at most every 10 minutes per server.
 */
export async function archiveClosed(force = false): Promise<number> {
  if (!force && Date.now() - lastArchive < 10 * 60 * 1000) return 0;
  lastArchive = Date.now();
  const due = (await allSessions()).filter(s => s.status === 'closed' && Date.now() - Date.parse(s.closedAt ?? s.openedAt) > ARCHIVE_AFTER_MS);
  if (!due.length) return 0;
  const written = new Map<string, string>();
  for (const s of due) {
    try {
      await updateDoc<TableSession, void>(archiveKey(s.id), () => s, d => { Object.assign(d, s); });
      written.set(s.id, JSON.stringify(s));
    } catch (error) {
      console.error('[orders] could not archive', s.id, error);
    }
  }
  await withSessions(sessions => {
    for (let i = sessions.length - 1; i >= 0; i--) {
      // Only if unchanged since it was copied (a late update stays here until the next run).
      if (written.get(sessions[i].id) === JSON.stringify(sessions[i])) sessions.splice(i, 1);
    }
  });
  return written.size;
}

/** "Forget guest": unlink their guest id from every payment (tables keep the money, not the person). */
export async function forgetGuestInOrders(guestId: string): Promise<void> {
  const strip = (s: TableSession) => {
    let hit = false;
    for (const p of s.payments ?? []) if (p.guestId === guestId) { delete p.guestId; hit = true; }
    return hit;
  };
  await withSessions(sessions => { sessions.forEach(strip); });
  for (const s of await listDocs<TableSession>('order/')) {
    if (s.payments?.some(p => p.guestId === guestId)) await updateDoc<TableSession, void>(archiveKey(s.id), () => s, d => { strip(d); });
  }
}
