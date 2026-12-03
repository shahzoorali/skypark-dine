import { NextResponse } from 'next/server';
import { OrderError, askForBill, cleanTable } from '@/lib/orders';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { table?: unknown } | null;
  const table = cleanTable(body?.table);
  if (!table) return NextResponse.json({ error: 'Unknown table.' }, { status: 400 });
  try {
    return NextResponse.json(await askForBill(table));
  } catch (error) {
    if (error instanceof OrderError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('[orders] bill failed', error);
    return NextResponse.json({ error: 'Something went wrong. Please ask our staff.' }, { status: 500 });
  }
}
