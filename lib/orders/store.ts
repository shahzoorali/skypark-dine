import { readDoc, updateDoc } from '@/lib/docStore';
import type { TableSession } from './types';

/** Table sessions, kept in one document (DynamoDB on Amplify, ./data locally). */
const DOC = 'orders.json';

export async function allSessions(): Promise<TableSession[]> {
  return readDoc<TableSession[]>(DOC, () => []);
}

/** Read-modify-write; safe across server copies. */
export function withSessions<T>(fn: (sessions: TableSession[]) => T | Promise<T>): Promise<T> {
  return updateDoc<TableSession[], T>(DOC, () => [], fn);
}

export async function openSessionFor(table: string): Promise<TableSession | undefined> {
  return (await allSessions()).find(s => s.table === table && s.status !== 'closed');
}
