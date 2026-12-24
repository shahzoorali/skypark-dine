import { cookies } from 'next/headers';
import { HERE_COOKIE, loadGeoLock, passed } from '@/lib/geoLock';
import { GUEST_COOKIE, guestStore } from '@/lib/guests';
import { notifyShoutouts, shoutoutsLiveConfig } from '@/lib/live';
import { cleanTable } from '@/lib/orders';
import { addShoutout, cleanShoutout, publicWall } from '@/lib/shoutouts';
import { tableAllowed } from '@/lib/tableKey';
import { throttle } from '@/lib/throttle';

export const dynamic = 'force-dynamic';

const throttled = throttle(60_000);
const fail = (error: string, status: number, code?: string) => Response.json({ error, code }, { status });

async function wall() {
  return { ...(await publicWall()), live: shoutoutsLiveConfig() };
}

export async function GET() {
  return Response.json(await wall(), { headers: { 'Cache-Control': 'no-store' } });
}

/** { text, table, k } — a guest at a table posts to the wall. Same checks as ordering: table code and location. */
export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  if (throttled(`ip:${ip}`, 30)) return fail('Please wait a moment and try again.', 429);
  const body = (await request.json().catch(() => null)) as { text?: unknown; table?: unknown; k?: unknown } | null;
  const table = cleanTable(body?.table);
  if (!table || !tableAllowed(table, body?.k)) return fail('Scan the QR code on your table to post.', 403);
  const clean = cleanShoutout(body?.text);
  if ('error' in clean) return fail(clean.error, 400);

  const jar = await cookies();
  const pass = jar.get(HERE_COOKIE)?.value;
  if (!passed(await loadGeoLock(), pass) && !passed(await loadGeoLock(true), pass)) return fail('Shoutouts are for guests at Skypark.', 403, 'LOCATION');

  const id = jar.get(GUEST_COOKIE)?.value;
  const guest = id ? await guestStore.get(id) : undefined;
  // First name only when signed in, and then never with the table: the wall is public.
  const first = guest?.account ? (guest.details?.firstName ?? guest.account.name)?.trim().split(/\s+/)[0]?.slice(0, 20) : undefined;
  const name = first && !('error' in cleanShoutout(first)) ? first : `Table ${table}`;
  const refused = await addShoutout({ name, text: clean.text, table, guestId: guest?.id });
  if (refused) return fail(refused, 409);
  await notifyShoutouts();
  return Response.json(await wall());
}
