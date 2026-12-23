import { cookies } from 'next/headers';
import { googleConfigured } from '@/lib/googleAuth';
import { hello, knowState } from '@/lib/member';
import { getMenu } from '@/lib/petpooja';
import { slugify } from '@/lib/photos';
import type { MenuItem } from '@/lib/menu';
import {
  CONSENT_COOKIE, GUEST_COOKIE, type GuestEvent, type GuestProfile,
  guestStore, lastVisit, newProfile, recommend, record, toRate, touch,
} from '@/lib/guests';

export const dynamic = 'force-dynamic';

const YEAR = 60 * 60 * 24 * 365;
const EVENTS: GuestEvent[] = ['view', 'favourite', 'unfavourite', 'ask', 'like', 'dislike', 'unrate'];

function cookieOptions() {
  return { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', maxAge: YEAR, path: '/' };
}

/**
 * The guest's profile. Undefined without consent. Only `create` callers (the
 * consent answer, and the page-load GET as a fallback for a lost cookie) may
 * make one — event posts never do, or parallel requests fired before the
 * cookie lands would each mint their own profile.
 */
async function currentProfile(create = false): Promise<GuestProfile | undefined> {
  const jar = await cookies();
  if (jar.get(CONSENT_COOKIE)?.value !== 'yes' && !create) return undefined;
  const id = jar.get(GUEST_COOKIE)?.value;
  const existing = id ? await guestStore.get(id) : undefined;
  if (existing || !create) return existing;
  const created = newProfile();
  await guestStore.save(created);
  jar.set(GUEST_COOKIE, created.id, cookieOptions());
  return created;
}

function card(item: MenuItem) {
  return { id: item.id, name: item.name, slug: slugify(item.name), price: item.price, diet: item.diet, inStock: item.inStock };
}

/** Profile summary + recommendations for the menu page. */
export async function GET() {
  const jar = await cookies();
  const consent = jar.get(CONSENT_COOKIE)?.value;
  if (consent !== 'yes') return Response.json({ consent: consent === 'no' ? 'no' : 'unset', googleSignIn: googleConfigured() });

  const profile = touch((await currentProfile(true))!);
  await guestStore.save(profile);
  const menu = await getMenu();
  const recs = recommend(profile, menu);
  const byId = new Map(menu.categories.flatMap(c => c.items).map(i => [i.id, i]));
  const visit = lastVisit(profile);
  // Only offer "last time" once that visit is over (not the round they just sent).
  const lastTime = visit && Date.now() - Date.parse(visit.at) > 3 * 60 * 60 * 1000
    ? {
        at: visit.at,
        items: visit.items.map(i => {
          const item = byId.get(i.id);
          return { id: i.id, slug: i.slug, name: i.name, quantity: i.quantity, price: item?.price ?? i.price, diet: item?.diet ?? 'unknown', available: Boolean(item?.inStock), rating: profile.ratings?.[i.slug] };
        }),
      }
    : undefined;
  return Response.json({
    consent: 'yes',
    googleSignIn: googleConfigured(),
    account: profile.account ? { email: profile.account.email, name: profile.account.name, picture: profile.account.picture } : undefined,
    member: knowState(profile),
    hello: hello(profile, menu),
    returning: profile.visits > 1,
    visits: profile.visits,
    favourites: profile.favourites,
    ratings: profile.ratings ?? {},
    toRate: toRate(profile),
    lastTime,
    recommendations: {
      favourites: recs.favourites.map(card),
      usual: recs.usual.map(card),
      tryNew: recs.tryNew.map(card),
    },
  }, { headers: { 'Cache-Control': 'no-store' } });
}

/**
 * { consent: 'yes' | 'no' } — answer to the notice ('no' also forgets them).
 * { event, dishSlug }      — something the guest did.
 */
export async function POST(request: Request) {
  let body: { consent?: unknown; event?: unknown; dishSlug?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const jar = await cookies();

  if (body.consent === 'yes' || body.consent === 'no') {
    jar.set(CONSENT_COOKIE, body.consent, { ...cookieOptions(), httpOnly: false });
    if (body.consent === 'no') await forget();
    else await currentProfile(true);
    return Response.json({ ok: true });
  }

  const event = body.event as GuestEvent;
  const dishSlug = typeof body.dishSlug === 'string' ? body.dishSlug.slice(0, 120) : '';
  if (!EVENTS.includes(event) || !dishSlug) {
    return Response.json({ error: 'Invalid event.' }, { status: 400 });
  }
  const profile = await currentProfile();
  if (!profile) return Response.json({ ok: false, reason: 'no-consent' });

  await guestStore.save(record(touch(profile), event, dishSlug));
  return Response.json({ ok: true, favourites: profile.favourites });
}

/** "Forget me": deletes the profile and the cookie. */
export async function DELETE() {
  await forget();
  return Response.json({ ok: true });
}

async function forget() {
  const jar = await cookies();
  const id = jar.get(GUEST_COOKIE)?.value;
  if (id) await guestStore.remove(id);
  jar.delete(GUEST_COOKIE);
}
