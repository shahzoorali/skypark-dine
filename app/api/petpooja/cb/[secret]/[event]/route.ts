import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { applyCallback } from '@/lib/orders';
import { istStamp } from '@/lib/orders/petpooja';
import { markSeen } from '@/lib/owner/health';

export const dynamic = 'force-dynamic';

const EVENTS = new Set(['add', 'edit', 'cancel', 'confirm', 'reject', 'close', 'bill']);

function secretMatches(given: string): boolean {
  const expected = process.env.PETPOOJA_CALLBACK_SECRET ?? '';
  if (!expected || given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

/**
 * PetPooja POS → us: KOT added / edited / cancelled / confirmed / rejected,
 * table closed, bill sent. The doc defines no signature, so the URL carries a
 * secret path segment, and outlet_id is checked too.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ secret: string; event: string }> },
) {
  const { secret, event } = await params;
  if (!secretMatches(secret) || !EVENTS.has(event)) {
    return NextResponse.json({ success: false }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const result = body ? await applyCallback(event, body) : null;
  const ok = result !== null;
  await markSeen('petpooja-callback', `${event}${ok ? '' : ', rejected'}`);
  return NextResponse.json(
    { status_code: ok ? 200 : 400, success: ok, message: ok ? 'success' : 'Invalid data', timestamp: istStamp(), ...(result ?? {}) },
    { status: ok ? 200 : 400 },
  );
}
