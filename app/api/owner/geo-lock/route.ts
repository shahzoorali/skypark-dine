import { NextResponse } from 'next/server';
import { RADIUS, saveGeoLock } from '@/lib/geoLock';
import { adminWith } from '@/lib/owner/auth';
import { logAdmin } from '@/lib/owner/log';

export const dynamic = 'force-dynamic';

/** {on, lat, lng, radius}  owner only, logged. */
export async function POST(request: Request) {
  const admin = await adminWith('owner');
  if (!admin) return NextResponse.json({ error: 'Only owners can change the location lock.' }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const { on, lat, lng, radius } = body;
  if (typeof on !== 'boolean') return NextResponse.json({ error: 'Choose on or off.' }, { status: 400 });
  if (typeof lat !== 'number' || typeof lng !== 'number' || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180) || (!lat && !lng)) {
    return NextResponse.json({ error: 'The location needs a latitude and a longitude.' }, { status: 400 });
  }
  if (typeof radius !== 'number' || !Number.isInteger(radius) || radius < RADIUS.min || radius > RADIUS.max) {
    return NextResponse.json({ error: `The distance must be ${RADIUS.min} to ${RADIUS.max} metres.` }, { status: 400 });
  }
  try {
    const change = await saveGeoLock({ on, lat, lng, radius }, admin.email);
    if (change) await logAdmin(admin.email, 'changed location lock', change);
    return NextResponse.json({ ok: true, changed: change });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
