import { NextResponse } from 'next/server';
import { HERE_COOKIE, HERE_MS, checkStaffCode, loadGeoLock, newPass, placeOf } from '@/lib/geoLock';

export const dynamic = 'force-dynamic';

/**
 * Shows this phone is at the cafe: {lat, lng, accuracy} or {code}. On success it
 * gets a 3-hour pass. The location is never stored or logged.
 */
export async function POST(request: Request) {
  const lock = await loadGeoLock(true); // fresh: it may have just been switched on
  if (!lock.on || !lock.secret) return NextResponse.json({ ok: true });
  const body = (await request.json().catch(() => null)) as { lat?: unknown; lng?: unknown; accuracy?: unknown; code?: unknown } | null;

  if (typeof body?.code === 'string') {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    const result = await checkStaffCode(lock, body.code.trim(), ip);
    if (result === 'locked') return NextResponse.json({ error: 'Too many wrong codes. Please order with our staff.' }, { status: 429 });
    if (result === 'wrong') return NextResponse.json({ error: 'That code isn’t right. Ask our staff for today’s code.' }, { status: 403 });
  } else {
    const { lat, lng, accuracy } = body ?? {};
    const ok = [lat, lng, accuracy].every(n => typeof n === 'number' && Number.isFinite(n)) && Math.abs(lat as number) <= 90 && Math.abs(lng as number) <= 180 && (accuracy as number) >= 0;
    if (!ok) return NextResponse.json({ error: 'We couldn’t read your location.' }, { status: 400 });
    const place = placeOf(lock, lat as number, lng as number, accuracy as number);
    if (place !== 'here') return NextResponse.json({ error: 'Not at the cafe.', place }, { status: 403 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(HERE_COOKIE, newPass(lock), {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: HERE_MS / 1000,
  });
  return response;
}
