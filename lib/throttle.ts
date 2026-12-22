/**
 * A "max tries per window" check, kept in this server's memory (each server
 * counts its own). Refused tries don't count, so tapping again while blocked
 * never makes the wait longer.
 */
export function throttle(windowMs: number) {
  const hits = new Map<string, number[]>();
  return function throttled(who: string, max: number, now = Date.now()): boolean {
    if (hits.size > 2000) for (const [k, at] of hits) if (now - at[at.length - 1] >= windowMs) hits.delete(k);
    const recent = (hits.get(who) ?? []).filter(t => now - t < windowMs);
    if (recent.length >= max) return true;
    recent.push(now);
    hits.set(who, recent);
    return false;
  };
}
