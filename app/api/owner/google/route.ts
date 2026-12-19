import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { STATE_COOKIE, authUrl, googleConfigured, publicOrigin } from '@/lib/googleAuth';

export const dynamic = 'force-dynamic';

/** Starts admin "Sign in with Google". Same Google redirect as guests; the callback sees `admin`. */
export async function GET(request: Request) {
  if (!googleConfigured()) return NextResponse.redirect(new URL('/owner/login?error=setup', publicOrigin(request)));
  const state = randomBytes(18).toString('base64url');
  (await cookies()).set(STATE_COOKIE, JSON.stringify({ state, returnTo: '/owner', admin: true }), {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 600, path: '/',
  });
  return NextResponse.redirect(authUrl(request, state));
}
