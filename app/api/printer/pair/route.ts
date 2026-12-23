import { NextResponse } from 'next/server';
import { pairPrinter } from '@/lib/printer';

export const dynamic = 'force-dynamic';

/** {code, pc, version} from the counter program → {token}. A code works once, for 10 minutes and 10 tries. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { code?: unknown; pc?: unknown; version?: unknown } | null;
  const token = await pairPrinter(body?.code, body?.pc, body?.version);
  if (!token) return NextResponse.json({ error: 'That code is wrong or has run out. Make a new one in admin, under Slip printer.' }, { status: 403 });
  return NextResponse.json({ token });
}
