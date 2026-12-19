import { readDoc, updateDoc } from '@/lib/docStore';

/** Admin log: one document per IST day (`admin-log/YYYY-MM-DD`). */

export interface LogEntry { at: string; by: string; action: string; detail?: string }

const istDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);

export async function logAdmin(by: string, action: string, detail?: string) {
  try {
    await updateDoc<{ entries: LogEntry[] }, void>(`admin-log/${istDay()}`, () => ({ entries: [] }), doc => {
      doc.entries.push({ at: new Date().toISOString(), by, action, ...(detail ? { detail: detail.slice(0, 300) } : {}) });
      // One DynamoDB item holds a day (400 KB max): keep the newest 1,000 so a flood of failed sign-ins can't break it.
      if (doc.entries.length > 1000) doc.entries = doc.entries.slice(-1000);
    });
  } catch (error) {
    console.error('[admin log]', error);
  }
}

const recentViews = new Map<string, number>();
/** Logs that an admin opened something, at most once per 10 minutes per admin and item (per server). */
export async function logView(by: string, what: string, detail: string) {
  const key = `${by}|${what}|${detail}`;
  const last = recentViews.get(key) ?? 0;
  if (Date.now() - last < 10 * 60 * 1000) return;
  recentViews.set(key, Date.now());
  if (recentViews.size > 500) recentViews.clear();
  await logAdmin(by, what, detail);
}

/** The last `days` days, newest first. */
export async function readLog(days = 14): Promise<LogEntry[]> {
  const out: LogEntry[] = [];
  for (let i = 0; i < days; i++) {
    const day = istDay(new Date(Date.now() - i * 86400000));
    out.push(...(await readDoc<{ entries: LogEntry[] }>(`admin-log/${day}`, () => ({ entries: [] }))).entries.reverse());
  }
  return out;
}
