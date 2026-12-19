import { readDoc, updateDoc } from '@/lib/docStore';
import type { OrderingMode } from '@/lib/orders/types';

/**
 * Ordering mode (off / mock / live), switched by an owner on /owner/mode and
 * kept in doc `ordering-mode`. If nobody has switched it there, the Amplify
 * variable ORDERING_MODE decides. Cached ~15 s per server.
 *
 * `orderingMode()` is synchronous (Razorpay key choice and the loyalty demo
 * need it), so request entry points call `await loadOrderingMode()` first.
 * A fresh server that has not loaded yet uses ORDERING_MODE.
 */
export const MODES = ['off', 'mock', 'live'] as const;
export interface ModeSetting { mode?: OrderingMode; updatedAt?: string; updatedBy?: string }

const known = (m: unknown): m is OrderingMode => (MODES as readonly unknown[]).includes(m);
export const envMode = (): OrderingMode => (known(process.env.ORDERING_MODE) ? (process.env.ORDERING_MODE as OrderingMode) : 'off');

let cache: { at: number; value: ModeSetting } | undefined;

export async function loadOrderingMode(force = false): Promise<ModeSetting> {
  if (!force && cache && Date.now() - cache.at < 15_000) return cache.value;
  const value = await readDoc<ModeSetting>('ordering-mode', () => ({})).catch(() => cache?.value ?? {});
  cache = { at: Date.now(), value };
  return value;
}

export function orderingMode(): OrderingMode {
  const m = cache?.value.mode;
  return known(m) ? m : envMode();
}

/** What is needed before live mode can be switched on (empty = ready). */
export function liveBlockers(): string[] {
  const out: string[] = [];
  const id = process.env.RAZORPAY_KEY_ID ?? '';
  if (!id || !process.env.RAZORPAY_KEY_SECRET) out.push('Razorpay live keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not set');
  else if (!id.startsWith('rzp_live_')) out.push('RAZORPAY_KEY_ID is not a live key');
  if (!process.env.RAZORPAY_WEBHOOK_SECRET) out.push('RAZORPAY_WEBHOOK_SECRET is not set');
  for (const v of ['PETPOOJA_ORDER_BASE_URL', 'PETPOOJA_REST_ID', 'PETPOOJA_PLATFORM_ID']) if (!process.env[v]) out.push(`${v} is not set`);
  return out;
}

/** Saves the mode; returns "old → new", or '' if unchanged. */
export async function saveOrderingMode(mode: OrderingMode, by: string): Promise<string> {
  await loadOrderingMode(true);
  const before = orderingMode();
  if (before === mode) return '';
  await updateDoc<ModeSetting, void>('ordering-mode', () => ({}), s => {
    s.mode = mode; s.updatedAt = new Date().toISOString(); s.updatedBy = by;
  });
  await loadOrderingMode(true);
  if (orderingMode() !== mode) throw new Error('The change was not saved. Try again.');
  return `${before} → ${mode}`;
}
