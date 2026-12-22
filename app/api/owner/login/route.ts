import { NextResponse } from 'next/server';
import { OWNER_COOKIE, PASSWORD_ADMIN, newSessionToken, ownerConfigured, passwordMatches } from '@/lib/owner/auth';
import { logAdmin } from '@/lib/owner/log';

export const dynamic = 'force-dynamic';

// Wrong passwords per 15 minutes: 5 per address, and 30 in all, because an
// address can be faked in the request. Google sign-in is never locked.
const WINDOW = 15 * 60 * 1000;
const attempts = new Map<string, number[]>();
let everyone: number[] = [];

export async function POST(request: Request) {
  if (!ownerConfigured()) {
    return NextResponse.json({ error: 'Set OWNER_PASSWORD (8+ characters) on the server first.' }, { status: 503 });
  }
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const now = Date.now();
  const recent = (attempts.get(ip) ?? []).filter(t => now - t < WINDOW);
  everyone = everyone.filter(t => now - t < WINDOW);
  if (!everyone.length) attempts.clear();
  if (recent.length >= 5 || everyone.length >= 30) {
    return NextResponse.json({ error: 'Too many tries. Wait 15 minutes.' }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
  if (typeof body?.password !== 'string' || !passwordMatches(body.password)) {
    attempts.set(ip, [...recent, now]);
    everyone.push(now);
    await logAdmin(PASSWORD_ADMIN, 'sign-in refused', `wrong password from ${ip}`);
    return NextResponse.json({ error: 'Wrong password.' }, { status: 401 });
  }

  attempts.delete(ip);
  const token = newSessionToken(PASSWORD_ADMIN);
  await logAdmin(PASSWORD_ADMIN, 'signed in', `shared password from ${ip}`);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(OWNER_COOKIE, token.value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: token.maxAge,
  });
  return response;
}
