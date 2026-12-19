import { NextResponse } from 'next/server';
import { adminWith } from '@/lib/owner/auth';
import { latestHealth, runHealth } from '@/lib/owner/health';

export const dynamic = 'force-dynamic';

// Fresh runs call paid APIs (Bedrock); allow one every 20 s per server.
let lastFresh = 0;

/** GET → latest report (≤10 min old); GET ?fresh=1 → run every check now. */
export async function GET(request: Request) {
  if (!(await adminWith('manager'))) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 });
  const fresh = new URL(request.url).searchParams.get('fresh') === '1' && Date.now() - lastFresh > 20_000;
  if (fresh) lastFresh = Date.now();
  const report = fresh ? await runHealth() : await latestHealth();
  return NextResponse.json(report, { headers: { 'Cache-Control': 'no-store' } });
}
