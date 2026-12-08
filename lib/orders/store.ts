import { dataFile } from '@/lib/dataDir';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { TableSession } from './types';

/**
 * Dev store: one JSON file. Serverless hosts (Amplify) do not keep files
 * between requests, so production needs a real database (DynamoDB) behind
 * the same three functions.
 */
const FILE = dataFile('orders.json');

let queue: Promise<unknown> = Promise.resolve();

async function readAll(): Promise<TableSession[]> {
  try {
    return JSON.parse(await fs.readFile(FILE, 'utf8')) as TableSession[];
  } catch {
    return [];
  }
}

async function writeAll(sessions: TableSession[]): Promise<void> {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(sessions, null, 2));
  await fs.rename(tmp, FILE);
}

/** Runs read-modify-write steps one at a time so two orders never clobber each other. */
export function withSessions<T>(fn: (sessions: TableSession[]) => T | Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const sessions = await readAll();
    const result = await fn(sessions);
    await writeAll(sessions);
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

export async function openSessionFor(table: string): Promise<TableSession | undefined> {
  const sessions = await readAll();
  return sessions.find(s => s.table === table && s.status !== 'closed');
}
