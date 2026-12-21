import { NextResponse } from 'next/server';
import { tableAllowed } from '@/lib/tableKey';
import { cleanTable, closeTable, loadOrderingMode, orderingMode, viewFor } from '@/lib/orders';

export const dynamic = 'force-dynamic';

/** Mock mode only: clears a test table. In live mode the till closes tables. */
export async function POST(request: Request) {
  await loadOrderingMode();
  if (orderingMode() !== 'mock') return NextResponse.json({ error: 'Not available.' }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { table?: unknown; k?: unknown } | null;
  const table = cleanTable(body?.table);
  if (!table) return NextResponse.json({ error: 'Unknown table.' }, { status: 400 });
  if (!tableAllowed(table, body?.k)) return NextResponse.json({ error: 'Please scan the QR code on your table.' }, { status: 403 });
  await closeTable(table);
  return NextResponse.json(await viewFor(table, body?.k));
}
