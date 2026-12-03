import { NextResponse } from 'next/server';
import { isOwner } from '@/lib/owner/auth';
import { cleanTable, closeTable } from '@/lib/orders';

export const dynamic = 'force-dynamic';

/**
 * Clears a table in the app (e.g. the guests left and the till was closed but
 * PetPooja's "table closed" message never arrived). Does not touch PetPooja.
 */
export async function POST(request: Request) {
  if (!(await isOwner())) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { table?: unknown } | null;
  const table = cleanTable(body?.table);
  if (!table) return NextResponse.json({ error: 'Unknown table.' }, { status: 400 });
  await closeTable(table);
  return NextResponse.json({ ok: true });
}
