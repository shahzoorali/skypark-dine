import { NextResponse } from 'next/server';
import { adminWith } from '@/lib/owner/auth';
import { logAdmin } from '@/lib/owner/log';
import { MODES, liveBlockers, saveOrderingMode } from '@/lib/orderingMode';
import type { OrderingMode } from '@/lib/orders/types';

export const dynamic = 'force-dynamic';

/** {mode, confirm?}  owner only, logged. Going live needs confirm "LIVE" and every live setting in place. */
export async function POST(request: Request) {
  const admin = await adminWith('owner');
  if (!admin) return NextResponse.json({ error: 'Only owners can switch the ordering mode.' }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as { mode?: unknown; confirm?: unknown };
  if (!(MODES as readonly unknown[]).includes(body.mode)) return NextResponse.json({ error: 'Unknown mode.' }, { status: 400 });
  const mode = body.mode as OrderingMode;
  if (mode === 'live') {
    if (body.confirm !== 'LIVE') return NextResponse.json({ error: 'Type LIVE to confirm.' }, { status: 400 });
    const blockers = liveBlockers();
    if (blockers.length) return NextResponse.json({ error: `Live mode is not ready: ${blockers.join('; ')}.` }, { status: 409 });
  }
  try {
    const change = await saveOrderingMode(mode, admin.email);
    if (change) await logAdmin(admin.email, 'switched ordering mode', change);
    return NextResponse.json({ ok: true, changed: change });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
