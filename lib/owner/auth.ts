import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

/**
 * Owner sign-in: one shared password (OWNER_PASSWORD in the environment),
 * then a signed, httpOnly cookie for 12 hours. Good enough for one café's
 * owner and manager; move to per-person accounts if more staff need it.
 */
export const OWNER_COOKIE = 'sp_owner';
const TTL_MS = 12 * 60 * 60 * 1000;

function signingKey(): string {
  // Changing the password signs everyone out.
  return createHash('sha256').update(`skypark-owner:${process.env.OWNER_PASSWORD ?? ''}`).digest('hex');
}

function sign(value: string): string {
  return createHmac('sha256', signingKey()).update(value).digest('hex');
}

export function ownerConfigured(): boolean {
  return (process.env.OWNER_PASSWORD ?? '').length >= 8;
}

export function passwordMatches(given: string): boolean {
  if (!ownerConfigured()) return false;
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(process.env.OWNER_PASSWORD!).digest();
  return timingSafeEqual(a, b);
}

export function newSessionToken(): { value: string; maxAge: number } {
  const expires = String(Date.now() + TTL_MS);
  return { value: `${expires}.${sign(expires)}`, maxAge: TTL_MS / 1000 };
}

export function tokenValid(token?: string): boolean {
  if (!token || !ownerConfigured()) return false;
  const [expires, mac] = token.split('.');
  if (!expires || !mac || Number(expires) < Date.now()) return false;
  const expected = sign(expires);
  return mac.length === expected.length && timingSafeEqual(Buffer.from(mac), Buffer.from(expected));
}

export async function isOwner(): Promise<boolean> {
  return tokenValid((await cookies()).get(OWNER_COOKIE)?.value);
}

/** For owner pages: sends anyone not signed in to the sign-in page. */
export async function requireOwner(): Promise<void> {
  if (!(await isOwner())) redirect('/owner/login');
}
