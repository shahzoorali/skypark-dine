import { NextResponse } from 'next/server';
import { notifyPrinter } from '@/lib/live';
import { adminWith } from '@/lib/owner/auth';
import { person } from '@/lib/owner/format';
import { logAdmin } from '@/lib/owner/log';
import { disconnectPrinter, newPairCode, reprintSlip, testSlip } from '@/lib/printer';

export const dynamic = 'force-dynamic';

const no = (error: string, status: number) => NextResponse.json({ error }, { status });

/** {action: 'code' | 'disconnect'} owner; {action: 'test'} or {action: 'reprint', id} manager. Logged. */
export async function POST(request: Request) {
  const admin = await adminWith('manager');
  if (!admin) return no('Sign in again.', 401);
  const body = (await request.json().catch(() => ({}))) as { action?: unknown; id?: unknown };
  switch (body.action) {
    case 'code': {
      if (admin.role !== 'owner') return no('Only owners can connect a printer.', 403);
      const made = await newPairCode(admin.email);
      await logAdmin(admin.email, 'made a slip printer code', '');
      return NextResponse.json(made);
    }
    case 'disconnect':
      if (admin.role !== 'owner') return no('Only owners can disconnect the printer.', 403);
      if (await disconnectPrinter()) {
        await notifyPrinter(); // it asks, is refused, and shows that at once
        await logAdmin(admin.email, 'disconnected the slip printer', '');
      }
      return NextResponse.json({ ok: true });
    case 'test':
      if (!(await testSlip(person(admin.email)))) return no('No printer is connected.', 409);
      await notifyPrinter();
      return NextResponse.json({ ok: true });
    case 'reprint': {
      const slip = await reprintSlip(String(body.id ?? ''));
      if (!slip) return no('That slip is gone, or no printer is connected. Reload the page.', 409);
      await notifyPrinter();
      await logAdmin(admin.email, 'reprinted a slip', slip.table ? `table ${slip.table} (${slip.id})` : slip.id);
      return NextResponse.json({ ok: true });
    }
    default:
      return no('Unknown action.', 400);
  }
}
