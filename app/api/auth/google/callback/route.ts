import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { CONSENT_COOKIE, GUEST_COOKIE, guestStore } from '@/lib/guests';
import { STATE_COOKIE, exchangeCode, publicOrigin, safeReturnTo } from '@/lib/googleAuth';

export const dynamic = 'force-dynamic';

const YEAR = 60 * 60 * 24 * 365;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const jar = await cookies();
  let saved: { state?: string; returnTo?: string } = {};
  try { saved = JSON.parse(jar.get(STATE_COOKIE)?.value ?? '{}'); } catch { /* treated as missing */ }
  jar.delete(STATE_COOKIE);
  const back = (extra = '') => {
    const target = new URL(safeReturnTo(saved.returnTo), publicOrigin(request));
    if (extra) target.searchParams.set('signin', extra);
    return NextResponse.redirect(target);
  };

  const code = url.searchParams.get('code');
  if (!code || !saved.state || url.searchParams.get('state') !== saved.state) return back('failed');

  try {
    const user = await exchangeCode(request, code);
    const id = await guestStore.signIn(jar.get(GUEST_COOKIE)?.value, {
      provider: 'google', sub: user.sub, email: user.email, name: user.name, picture: user.picture, linkedAt: new Date().toISOString(),
    });
    const options = { sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', maxAge: YEAR, path: '/' };
    jar.set(GUEST_COOKIE, id, { ...options, httpOnly: true });
    // Signing in is agreeing to have the profile kept (the button says so).
    jar.set(CONSENT_COOKIE, 'yes', options);
    return back();
  } catch (error) {
    console.error('[auth] Google sign-in failed', error);
    return back('failed');
  }
}
