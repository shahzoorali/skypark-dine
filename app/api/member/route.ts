import { cookies } from 'next/headers';
import { HERE_COOKIE, loadGeoLock, passed } from '@/lib/geoLock';
import { GUEST_COOKIE, guestStore, type GuestProfile } from '@/lib/guests';
import { COMPANY, NEEDS, cleanNeed, finishedVisit, forgetVisit, insight, knowState, noteEarlierToday, noteVisit, setKnow, setNeed, syncVisits, type Company, type Visit } from '@/lib/member';
import { loadOrderingMode } from '@/lib/orderingMode';
import { cleanTable } from '@/lib/orders';
import { openSessionFor } from '@/lib/orders/store';
import { tableAllowed } from '@/lib/tableKey';

export const dynamic = 'force-dynamic';

async function me(): Promise<GuestProfile | undefined> {
  const id = (await cookies()).get(GUEST_COOKIE)?.value;
  return id ? guestStore.get(id) : undefined;
}

const visitView = (v: Visit) => ({ id: v.id, at: v.at, table: v.table, test: v.test, items: v.items ?? [], mine: v.mine, company: v.company });

/** Everything we hold for the member's own page (/memory). */
function view(p: GuestProfile | undefined) {
  const state = knowState(p);
  if (!p || state === 'none') return { state };
  const i = insight(p);
  return {
    state,
    offers: p.details?.offersConsent?.yes === true,
    diet: p.details?.diet, allergies: p.details?.allergies ?? [],
    needs: (p.member?.needs ?? []).map(n => n.need), allNeeds: NEEDS,
    habits: { visits: i.visits, weekday: i.weekday, time: i.time, company: i.company && COMPANY[i.company], usual: i.usual.map(u => u.name) },
    visits: (p.member?.visits ?? []).map(visitView),
  };
}
const reply = (body: unknown) => Response.json(body, { headers: { 'Cache-Control': 'no-store' } });

export async function GET() {
  await loadOrderingMode();
  const p = await me();
  return reply(view(p && knowState(p) === 'on' ? await syncVisits(p) : p));
}

/**
 * {action: 'know', yes}             — keep visits and habits, or stop and delete them
 * {action: 'offers', yes}           — messages with offers
 * {action: 'need', need, yes}       — remember (or not) one food need
 * {action: 'here', table, k}        — this phone opened its table's link
 * {action: 'after', table, openedAt} → { visit } the visit that just ended
 * {action: 'visit', id, mine?, company?} — which dishes were theirs, who they came with
 * {action: 'forgetVisit', id}
 */
export async function POST(request: Request) {
  const p = await me();
  const state = knowState(p);
  if (!p || state === 'none') return Response.json({ error: 'This is for loyalty members.' }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  await loadOrderingMode();

  if (body.action === 'here' || body.action === 'after') {
    const table = cleanTable(body.table);
    if (!table || state !== 'on') return reply({ ok: false });
    if (body.action === 'after') {
      const visit = typeof body.openedAt === 'string' ? await finishedVisit(p, table, body.openedAt) : undefined;
      return reply({ visit: visit && visitView(visit) });
    }
    // A saved link opened at home is not a visit, where we are able to tell.
    if (!tableAllowed(table, body.k) || !passed(await loadGeoLock(), (await cookies()).get(HERE_COOKIE)?.value)) return reply({ ok: false });
    const session = await openSessionFor(table);
    await noteVisit(p.id, 'scan', table, // Only a table still ordering: a billed one may be the last guests', not cleared yet.
      session?.status === 'open' ? session : undefined);
    return reply({ ok: true });
  }

  const yes = body.yes === true;
  const need = cleanNeed(body.need);
  const updated = await guestStore.update(p.id, g => {
    if (body.action === 'know') setKnow(g, yes);
    else if (body.action === 'offers') (g.details ??= {}).offersConsent = { yes, at: new Date().toISOString() };
    else if (knowState(g) === 'on') {
      const visit = g.member!.visits?.find(v => v.id === body.id);
      if (body.action === 'need' && need) setNeed(g, need, yes);
      else if (body.action === 'forgetVisit') forgetVisit(g, body.id);
      else if (body.action === 'visit' && visit) {
        if (Array.isArray(body.mine)) visit.mine = (visit.items ?? []).map(i => i.slug).filter(s => (body.mine as unknown[]).includes(s));
        if (typeof body.company === 'string' && Object.hasOwn(COMPANY, body.company)) visit.company = body.company as Company;
      }
    }
    return structuredClone(g);
  });
  if (body.action === 'know' && yes && updated) {
    await noteEarlierToday(updated).catch(error => console.error('[member] earlier today', error));
    return reply(view(await guestStore.get(p.id)));
  }
  return reply(view(updated));
}
