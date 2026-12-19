import { NextResponse } from 'next/server';
import { OWNER_COOKIE, PASSWORD_ADMIN, newSessionToken, ownerConfigured, passwordMatches } from '@/lib/owner/auth';
import { logAdmin } from '@/lib/owner/log';

export const dynamic = 'force-dynamic';

// 5 wrong passwords per 15 minutes per IP, then locked out.
const attempts = new Map<string, number[]>();

export async function POST(request: Request) {
  if (!ownerConfigured()) {
    return NextResponse.json({ error: 'Set OWNER_PASSWORD (8+ characters) on the server first.' }, { status: 503 });
  }
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const now = Date.now();
  const recent = (attempts.get(ip) ?? []).filter(t => now - t < 15 * 60 * 1000);
  if (recent.length >= 5) {
    return NextResponse.json({ error: 'Too many tries. Wait 15 minutes.' }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
  if (typeof body?.password !== 'string' || !passwordMatches(body.password)) {
    attempts.set(ip, [...recent, now]);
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
