import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { readDoc, updateDoc } from '@/lib/docStore';

/**
 * Location lock: when on, a phone can send an order only after showing it is at
 * the cafe, by its location or by today's staff code. Switched by an owner on
 * /owner/mode; kept in doc `geo-lock`, cached ~15 s per server. Starts off.
 *
 * Only a signed "passed until" cookie is kept on the phone. The guest's
 * location is checked and dropped, never stored or logged.
 *
 * A phone's location can be faked, so this stops shared links and pranks, not a
 * determined person. Table codes (lib/tableKey.ts) are the other half.
 */
export const HERE_COOKIE = 'sp_here';
export const HERE_MS = 3 * 60 * 60 * 1000;
export const RADIUS = { min: 50, max: 5000 } as const;

export interface GeoLock {
  on: boolean;
  lat: number;
  lng: number;
  /** Metres. */
  radius: number;
  /** Signs the pass and makes the daily staff code. Never leaves the server. */
  secret?: string;
  updatedAt?: string;
  updatedBy?: string;
}

const start = (): GeoLock => ({ on: false, lat: 17.407909847208128, lng: 78.44250578474512, radius: 500 });

let cache: { at: number; value: GeoLock } | undefined;

/** If storage can't be read, the last known setting stands (off on a fresh server), so orders never stop for that. */
export async function loadGeoLock(force = false): Promise<GeoLock> {
  if (!force && cache && Date.now() - cache.at < 15_000) return cache.value;
  const value = await readDoc<GeoLock>('geo-lock', start).catch(e => {
    console.error('[geo-lock] could not read the setting', e);
    return cache?.value ?? start();
  });
  cache = { at: Date.now(), value };
  return value;
}

/** Saves the setting; returns what changed, or '' if nothing did. */
export async function saveGeoLock(next: Pick<GeoLock, 'on' | 'lat' | 'lng' | 'radius'>, by: string): Promise<string> {
  const change = await updateDoc<GeoLock, string>('geo-lock', start, s => {
    const parts: string[] = [];
    if (s.on !== next.on) parts.push(next.on ? 'on' : 'off');
    if (s.radius !== next.radius) parts.push(`${s.radius} m → ${next.radius} m`);
    if (s.lat !== next.lat || s.lng !== next.lng) parts.push(`moved to ${next.lat.toFixed(6)}, ${next.lng.toFixed(6)}`);
    s.secret ??= randomBytes(32).toString('hex');
    if (parts.length) Object.assign(s, next, { updatedAt: new Date().toISOString(), updatedBy: by });
    return parts.join('; ');
  });
  await loadGeoLock(true);
  return change;
}

/** Metres between two points. */
export function metresBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export type Place = 'here' | 'far' | 'unsure';

/** Indoors a phone can be off by a lot, so up to 300 m of its own stated error is forgiven. */
export function placeOf(lock: GeoLock, lat: number, lng: number, accuracy: number): Place {
  const away = metresBetween(lock, { lat, lng });
  if (accuracy <= 1000 && away - Math.min(accuracy, 300) <= lock.radius) return 'here';
  return away - accuracy <= lock.radius ? 'unsure' : 'far';
}

const sign = (lock: GeoLock, value: string) => createHmac('sha256', lock.secret!).update(value).digest('hex');
/** Typed or cookie text can hold any characters, so compare bytes, not letters. */
function same(given: string, want: string): boolean {
  const a = Buffer.from(given), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function newPass(lock: GeoLock): string {
  const until = String(Date.now() + HERE_MS);
  return `${until}.${sign(lock, `here:${until}`)}`;
}

/** May this phone order? Always yes while the lock is off. */
export function passed(lock: GeoLock, pass: string | undefined): boolean {
  if (!lock.on || !lock.secret) return true;
  const [until, mac] = pass?.split('.') ?? [];
  return Boolean(mac) && Number(until) > Date.now() && same(mac, sign(lock, `here:${until}`));
}

/** Four digits, new every day at 5 am India time, so it never changes during service. */
export function staffCode(lock: GeoLock, now = Date.now()): string | undefined {
  if (!lock.secret) return undefined;
  const day = new Date(now + 30 * 60_000).toISOString().slice(0, 10); // UTC+5:30, less 5 h
  return String(parseInt(sign(lock, `code:${day}`).slice(0, 12), 16) % 10_000).padStart(4, '0');
}

const TRIES = { perPhone: 15, all: 40 };

/** Checks a typed code. Wrong tries are counted across servers, per hour. */
export async function checkStaffCode(lock: GeoLock, given: string, ip: string): Promise<'ok' | 'wrong' | 'locked'> {
  const want = staffCode(lock);
  if (!want) return 'wrong';
  const who = sign(lock, `ip:${ip}`).slice(0, 12);
  return updateDoc<{ hour: number; all: number; by: Record<string, number> }, 'ok' | 'wrong' | 'locked'>(
    'geo-tries', () => ({ hour: 0, all: 0, by: {} }), t => {
      const hour = Math.floor(Date.now() / 3_600_000);
      if (t.hour !== hour) Object.assign(t, { hour, all: 0, by: {} });
      if (t.all >= TRIES.all || (t.by[who] ?? 0) >= TRIES.perPhone) return 'locked';
      if (same(given, want)) return 'ok';
      t.all++;
      t.by[who] = (t.by[who] ?? 0) + 1;
      return 'wrong';
    });
}
