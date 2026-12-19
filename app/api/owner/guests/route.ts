import { NextResponse } from 'next/server';
import { adminWith } from '@/lib/owner/auth';
import { guestStore } from '@/lib/guests';
import { adjustLoyalty, displayName } from '@/lib/owner/guests';
import { logAdmin } from '@/lib/owner/log';

export const dynamic = 'force-dynamic';

/**
 * {action: 'reveal', id}                                  manager+ → { phone }   (logged)
 * {action: 'spend', id, rupees, reason}                   manager+
 * {action: 'reward', id, change: 1 | -1, reason}          manager+
 * {action: 'forget', id, confirm: <guest name>}           owner
 */
export async function POST(request: Request) {
  const admin = await adminWith('manager');
  if (!admin) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = typeof body.id === 'string' ? body.id : '';
  const guest = id ? await guestStore.get(id) : undefined;
  if (!guest) return NextResponse.json({ error: 'Guest not found.' }, { status: 404 });
  const who = `${displayName(guest)} (${guest.id.slice(0, 8)})`;
  const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 160) : '';

  switch (body.action) {
    case 'reveal': {
      const phone = guest.details?.phone?.e164;
      if (!phone) return NextResponse.json({ error: 'No phone number.' }, { status: 404 });
      await logAdmin(admin.email, 'revealed phone', who);
      return NextResponse.json({ phone });
    }
    case 'spend':
    case 'reward': {
      if (reason.length < 3) return NextResponse.json({ error: 'Give a reason.' }, { status: 400 });
      let error: string | undefined;
      if (body.action === 'spend') {
        const rupees = Number(body.rupees);
        if (!Number.isFinite(rupees) || rupees === 0 || Math.abs(rupees) > 100000) {
          return NextResponse.json({ error: 'Enter an amount between -₹1,00,000 and ₹1,00,000.' }, { status: 400 });
        }
        error = await adjustLoyalty(id, { kind: 'spend', rupees, reason }, admin.email);
        if (!error) await logAdmin(admin.email, 'adjusted loyalty spend', `${who}: ${rupees > 0 ? '+' : ''}₹${rupees} — ${reason}`);
      } else {
        const change = body.change === -1 ? -1 : body.change === 1 ? 1 : 0;
        if (!change) return NextResponse.json({ error: 'Bad request.' }, { status: 400 });
        error = await adjustLoyalty(id, { kind: 'reward', change, reason }, admin.email);
        if (!error) await logAdmin(admin.email, change > 0 ? 'gave a reward' : 'removed a reward', `${who} — ${reason}`);
      }
      return error ? NextResponse.json({ error }, { status: 400 }) : NextResponse.json({ ok: true });
    }
    case 'forget': {
      if (admin.role !== 'owner') return NextResponse.json({ error: 'Only owners can forget a guest.' }, { status: 403 });
      if (body.confirm !== 'FORGET') return NextResponse.json({ error: 'Type FORGET to confirm.' }, { status: 400 });
      await guestStore.remove(id);
      await logAdmin(admin.email, 'forgot guest', `${who}${reason ? ` — ${reason}` : ''}`);
      return NextResponse.json({ ok: true });
    }
  }
  return NextResponse.json({ error: 'Bad request.' }, { status: 400 });
}
