import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { atLeast, roleOf, type Role } from '@/lib/owner/admins';

/**
 * Admin sign-in for /owner.
 *
 * Main way: "Sign in with Google" for emails on the admin list
 * (lib/owner/admins.ts). Each person has a role; the role is checked again on
 * every request (list cached 30 s per server), so removal takes effect within 30 s.
 *
 * Fallback: the shared OWNER_PASSWORD, which signs in as an owner named
 * "password" (for emergencies; remove OWNER_PASSWORD once Google works).
 *
 * Session cookie: `<expires>.<email b64url>.<hmac>`, 12 hours.
 */
export const OWNER_COOKIE = 'sp_owner';
const TTL_MS = 12 * 60 * 60 * 1000;
export const PASSWORD_ADMIN = 'password';

/** Undefined when the server has no secret at all: then no session is valid (a known key could be forged). */
function signingKey(): string | undefined {
  const secret = process.env.OWNER_SESSION_SECRET
    || [process.env.OWNER_PASSWORD, process.env.GOOGLE_CLIENT_SECRET].filter(Boolean).join('|');
  return secret.length >= 8 ? createHash('sha256').update(`skypark-owner:${secret}`).digest('hex') : undefined;
}

const sign = (value: string, key: string) => createHmac('sha256', key).update(value).digest('hex');

export function ownerConfigured(): boolean {
  return (process.env.OWNER_PASSWORD ?? '').length >= 8;
}

export function passwordMatches(given: string): boolean {
  if (!ownerConfigured()) return false;
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(process.env.OWNER_PASSWORD!).digest();
  return timingSafeEqual(a, b);
}

export function newSessionToken(email: string): { value: string; maxAge: number } {
  const key = signingKey();
  if (!key) throw new Error('No session secret on the server.');
  const body = `${Date.now() + TTL_MS}.${Buffer.from(email.toLowerCase()).toString('base64url')}`;
  return { value: `${body}.${sign(body, key)}`, maxAge: TTL_MS / 1000 };
}

function emailFromToken(token?: string): string | undefined {
  const parts = token?.split('.');
  if (!parts || parts.length !== 3) return;
  const [expires, email64, mac] = parts;
  const key = signingKey();
  if (!key || !(Number(expires) > Date.now())) return;
  const expected = sign(`${expires}.${email64}`, key);
  if (mac.length !== expected.length || !timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return;
  return Buffer.from(email64, 'base64url').toString('utf8');
}

export interface Admin { email: string; role: Role }

/** The signed-in admin, with their current role; undefined if none. */
export async function currentAdmin(): Promise<Admin | undefined> {
  const email = emailFromToken((await cookies()).get(OWNER_COOKIE)?.value);
  if (!email) return;
  if (email === PASSWORD_ADMIN) return ownerConfigured() ? { email, role: 'owner' } : undefined;
  const role = await roleOf(email);
  return role ? { email, role } : undefined;
}

/** For APIs: the admin if they have at least `min`, else undefined. */
export async function adminWith(min: Role): Promise<Admin | undefined> {
  const admin = await currentAdmin();
  return admin && atLeast(admin.role, min) ? admin : undefined;
}

export async function isOwner(min: Role = 'manager'): Promise<boolean> {
  return Boolean(await adminWith(min));
}

/** For pages: login if signed out; staff who lack the role go to live tables. */
export async function requireOwner(min: Role = 'manager'): Promise<Admin> {
  const admin = await currentAdmin();
  if (!admin) redirect('/owner/login');
  if (!atLeast(admin.role, min)) redirect(admin.role === 'staff' ? '/owner/live' : '/owner');
  return admin;
}
