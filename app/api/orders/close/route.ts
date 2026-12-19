import { NextResponse } from 'next/server';
import { cleanTable, closeTable, loadOrderingMode, orderingMode, viewFor } from '@/lib/orders';

export const dynamic = 'force-dynamic';

/** Mock mode only: clears a test table. In live mode the till closes tables. */
export async function POST(request: Request) {
  await loadOrderingMode();
  if (orderingMode() !== 'mock') return NextResponse.json({ error: 'Not available.' }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { table?: unknown } | null;
  const table = cleanTable(body?.table);
  if (!table) return NextResponse.json({ error: 'Unknown table.' }, { status: 400 });
  await closeTable(table);
  return NextResponse.json(await viewFor(table));
}
