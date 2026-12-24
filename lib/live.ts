import { keyMatches, tableKey, tableKeysRequired } from '@/lib/tableKey';

/**
 * Live table updates over AWS AppSync Events (ap-south-1). When a table
 * changes, the server sends a one-line "changed" notice on the table's
 * channel; every phone at the table re-reads it from /api/orders. The notice
 * carries no order data, so a forged one only causes an extra read.
 *
 * Channels: /tables/<table>-<code> for phones that scanned the real QR, and
 * /tables/<table>-open while old QR codes (no code) are still allowed.
 */
const http = () => process.env.LIVE_EVENTS_HTTP;
const realtime = () => process.env.LIVE_EVENTS_REALTIME;
const apiKey = () => process.env.LIVE_EVENTS_API_KEY;

const segment = (table: string) => table.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 't';

function channels(table: string): string[] {
  const out: string[] = [];
  const code = tableKey(table);
  if (code) out.push(`/tables/${segment(table)}-${code}`);
  if (!tableKeysRequired()) out.push(`/tables/${segment(table)}-open`);
  return out;
}

export interface LiveConfig { url: string; host: string; key: string; channel: string }

/** What a phone needs to listen to its table, or nothing (not set up, or wrong code). */
export function liveConfigFor(table: string, given: unknown): LiveConfig | undefined {
  const host = http(); const rt = realtime(); const key = apiKey();
  if (!host || !rt || !key) return undefined;
  const code = tableKey(table);
  let channel: string | undefined;
  if (code && keyMatches(table, given)) channel = `/tables/${segment(table)}-${code}`;
  else if (!tableKeysRequired()) channel = `/tables/${segment(table)}-open`;
  return channel ? { url: `wss://${rt}/event/realtime`, host, key, channel } : undefined;
}

/** Tells every phone at these tables to re-read. Best effort, never throws. */
export async function notifyTables(tables: Iterable<string>): Promise<void> {
  await publish([...new Set(tables)].flatMap(table => channels(table)));
}

async function publish(to: string[]): Promise<void> {
  const host = http(); const key = apiKey();
  if (!host || !key) return;
  const sends = to.map(channel =>
    fetch(`https://${host}/event`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key },
      body: JSON.stringify({ channel, events: [JSON.stringify({ t: 'changed', at: Date.now() })] }),
      signal: AbortSignal.timeout(2500),
    }).then(r => { if (!r.ok) console.error('[live] publish', channel, r.status); }),
  );
  await Promise.allSettled(sends).then(results => {
    for (const r of results) if (r.status === 'rejected') console.error('[live] publish failed', r.reason);
  });
}

/**
 * The slip printer's own channel (lib/printer.ts), with a code only the server
 * and the paired program know. Same rule: the notice only says "check now".
 */
function printerChannel(): string | undefined {
  const code = tableKey('\u0000slip-printer');
  return code ? `/tables/slip-printer-${code}` : undefined;
}

export function printerLiveConfig(): LiveConfig | undefined {
  const host = http(); const rt = realtime(); const key = apiKey(); const channel = printerChannel();
  return host && rt && key && channel ? { url: `wss://${rt}/event/realtime`, host, key, channel } : undefined;
}

export async function notifyPrinter(): Promise<void> {
  const channel = printerChannel();
  if (channel) await publish([channel]);
}

/** The public Shoutouts wall (lib/shoutouts.ts); the notice only says "read it again". */
const SHOUTOUTS = '/tables/shoutouts-wall-public';

export function shoutoutsLiveConfig(): LiveConfig | undefined {
  const host = http(); const rt = realtime(); const key = apiKey();
  return host && rt && key ? { url: `wss://${rt}/event/realtime`, host, key, channel: SHOUTOUTS } : undefined;
}

export const notifyShoutouts = () => publish([SHOUTOUTS]);

/** AppSync API keys last at most a year. Update this (or LIVE_EVENTS_KEY_EXPIRES, YYYY-MM-DD) when the key is renewed. */
export function liveKeyExpiry() {
  const date = process.env.LIVE_EVENTS_KEY_EXPIRES || '2027-12-20';
  const daysLeft = Math.ceil((Date.parse(`${date}T00:00:00+05:30`) - Date.now()) / 86400000);
  return { date, daysLeft };
}
