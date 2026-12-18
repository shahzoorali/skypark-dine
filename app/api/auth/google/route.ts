import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { STATE_COOKIE, authUrl, googleConfigured, safeReturnTo } from '@/lib/googleAuth';

export const dynamic = 'force-dynamic';

/** Starts "Sign in with Google". ?returnTo=/path brings the guest back where they were. */
export async function GET(request: Request) {
  if (!googleConfigured()) return NextResponse.json({ error: 'Google sign-in is not set up yet.' }, { status: 503 });
  const state = randomBytes(18).toString('base64url');
  const returnTo = safeReturnTo(new URL(request.url).searchParams.get('returnTo'));
  (await cookies()).set(STATE_COOKIE, JSON.stringify({ state, returnTo }), {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 600, path: '/',
  });
  return NextResponse.redirect(authUrl(request, state));
}
