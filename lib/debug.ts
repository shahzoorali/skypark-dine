import { readDoc, updateDoc } from '@/lib/docStore';

/**
 * Debug mode (development phase): an owner switches it on at /owner/logs.
 * While on, `dlog` writes extra detail (PetPooja and Razorpay traffic) to the
 * server log, which /owner/logs reads back from CloudWatch. It switches itself
 * off after 24 h so detailed logging is never left running by accident.
 * Kept in doc `debug-mode`, cached ~15 s per server.
 */
export interface DebugSetting { until?: string; by?: string }
const HOURS = 24;

let cache: { at: number; value: DebugSetting } | undefined;

export async function loadDebug(force = false): Promise<DebugSetting> {
  if (!force && cache && Date.now() - cache.at < 15_000) return cache.value;
  const value = await readDoc<DebugSetting>('debug-mode', () => ({})).catch(() => cache?.value ?? {});
  cache = { at: Date.now(), value };
  return value;
}

export const debugUntil = (s: DebugSetting) => (s.until && Date.parse(s.until) > Date.now() ? s.until : undefined);

export async function debugOn(): Promise<boolean> {
  return Boolean(debugUntil(await loadDebug()));
}

export async function saveDebug(on: boolean, by: string): Promise<string | undefined> {
  const until = on ? new Date(Date.now() + HOURS * 3600_000).toISOString() : undefined;
  await updateDoc<DebugSetting, void>('debug-mode', () => ({}), s => { s.until = until; s.by = by; });
  await loadDebug(true);
  return until;
}

const SECRET_KEYS = /(secret|password|token|key|signature|authorization|access|otp)/i;
const PHONE_KEYS = /(phone|mobile|contact)/i;

/** Copies a value with secrets removed and phone numbers shortened to the last 3 digits. */
export function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) return '…';
  if (Array.isArray(value)) return value.slice(0, 50).map(v => redact(v, depth + 1));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_KEYS.test(k) && !/order|item|kot/i.test(k)) out[k] = '[hidden]';
      else if (PHONE_KEYS.test(k) && (typeof v === 'string' || typeof v === 'number')) out[k] = String(v).replace(/\d(?=\d{3})/g, '•');
      else out[k] = redact(v, depth + 1);
    }
    return out;
  }
  if (typeof value === 'string' && value.length > 2000) return `${value.slice(0, 2000)}…`;
  return value;
}

/** One line in the server log, only while debug mode is on. Never throws. */
export async function dlog(tag: string, message: string, data?: unknown) {
  try {
    if (!(await debugOn())) return;
    console.log(`[debug:${tag}] ${message}${data === undefined ? '' : ` ${JSON.stringify(redact(data))}`}`);
  } catch { /* logging must never break a request */ }
}
