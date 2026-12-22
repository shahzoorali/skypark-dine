/** Shared wording for admin pages. All times are the café's (IST). */
const IST = 'Asia/Kolkata';

export const rupees = (n: number, paise = false) =>
  `₹${n.toLocaleString('en-IN', { minimumFractionDigits: paise && n % 1 ? 2 : 0, maximumFractionDigits: paise ? 2 : 0 })}`;
export const when = (iso?: string) =>
  iso ? new Date(iso).toLocaleString('en-IN', { timeZone: IST, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';
export const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { timeZone: IST, day: 'numeric', month: 'short' });
export const longDay = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { timeZone: IST, weekday: 'long', day: 'numeric', month: 'long' });
export const clock = (iso: string, seconds = false) =>
  new Date(iso).toLocaleTimeString('en-IN', { timeZone: IST, hour: 'numeric', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}) });
export const nowIso = () => new Date().toISOString();

/** "12 min", "2 h 5 min", "3 days" since then. */
export function since(iso: string): string {
  const m = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000));
  if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
  const d = Math.floor(m / 1440);
  return `${d} day${d > 1 ? 's' : ''}`;
}

/** The shared password signs in as "password". */
export const person = (by?: string) => (by === 'password' ? 'Shared password' : by ?? 'someone');
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;

export const TABLE_STATUS: Record<string, string> = { open: 'Ordering', bill_requested: 'Bill requested', billed: 'Bill sent', paid: 'Paid', closed: 'Closed' };
export const KOT_STATUS: Record<string, string> = { sending: 'Sending', sent: 'Waiting for till', accepted: 'Accepted', rejected: 'Rejected', cancelled: 'Cancelled', failed: 'Failed' };
export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'plain';
export const TABLE_TONE: Record<string, Tone> = { open: 'ok', bill_requested: 'warn', billed: 'warn', paid: 'info', closed: 'plain' };
export const KOT_TONE: Record<string, Tone> = { sending: 'warn', sent: 'warn', accepted: 'ok', rejected: 'bad', cancelled: 'plain', failed: 'bad' };
