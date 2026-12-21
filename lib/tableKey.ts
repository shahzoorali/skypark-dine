import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Table QR codes carry a short code (`?table=11&k=…`) worked out from
 * TABLE_KEY_SECRET, so a typed or guessed table link can't order, see the
 * table's orders or listen to its live updates.
 *
 * TABLE_KEY_REQUIRED=1 turns the check on (after the new QR codes are on the
 * tables). Until then links without a code still order, but only phones with
 * the right code get the private live channel.
 */
export function tableKey(table: string): string | undefined {
  const secret = process.env.TABLE_KEY_SECRET;
  if (!secret) return undefined;
  return createHmac('sha256', secret).update(`table:${table}`).digest('hex').slice(0, 10);
}

export const tableKeysRequired = () => process.env.TABLE_KEY_REQUIRED === '1' && Boolean(process.env.TABLE_KEY_SECRET);

/** Whether `given` is this table's code. */
export function keyMatches(table: string, given: unknown): boolean {
  const want = tableKey(table);
  if (!want || typeof given !== 'string' || given.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(want));
}

/** May this request act on the table? */
export function tableAllowed(table: string, given: unknown): boolean {
  return !tableKeysRequired() || keyMatches(table, given);
}
