import { cookies } from 'next/headers';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  CONSENT_COOKIE, GUEST_COOKIE, type GuestProfile, type LoyaltyCard,
  guestStore,
} from '@/lib/guests';
import { applyDetails } from '@/lib/profile';
import { isCardDesign } from '@/lib/cardDesigns';
import { isComplete } from '@/lib/profileCore';
import { claimCode, claimPayments } from '@/lib/orders';
import { loadOrderingMode } from '@/lib/orderingMode';
import { addSpend, cardView as view, cleanPersonal, demoEnabled, newCard, rules } from '@/lib/loyalty';

export const dynamic = 'force-dynamic';

const YEAR = 60 * 60 * 24 * 365;

// Wrong-PIN lockout per card (per instance): 5 tries per 15 minutes.
const failures = new Map<string, number[]>();
const LOCK_WINDOW_MS = 15 * 60 * 1000;

type Outcome = { error: string; status: number } | { card: ReturnType<typeof view> };

/** Applies a loyalty change atomically; the check and the change see the same data. */
async function change(id: string, fn: (card: LoyaltyCard, profile: GuestProfile) => Outcome): Promise<Response> {
  const outcome = await guestStore.update<Outcome>(id, profile =>
    profile.loyalty ? fn(profile.loyalty, profile) : { error: 'Join the loyalty card first.', status: 400 });
  if (!outcome) return Response.json({ error: 'Join the loyalty card first.' }, { status: 400 });
  if ('error' in outcome) return Response.json({ error: outcome.error }, { status: outcome.status });
  return Response.json(outcome.card);
}

async function load(): Promise<GuestProfile | undefined> {
  const jar = await cookies();
  const id = jar.get(GUEST_COOKIE)?.value;
  return id ? guestStore.get(id) : undefined;
}

function pinMatches(pin: unknown): boolean {
  const expected = process.env.LOYALTY_STAFF_PIN;
  if (!expected || typeof pin !== 'string') return false;
  // Hash both so the comparison is constant-time whatever the lengths.
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(pin), digest(expected));
}

export async function GET() {
  await loadOrderingMode();
  const profile = await load();
  if (!profile?.account) {
    // Signed out: show the offer, never the card.
    return Response.json({ member: false, signedIn: false, ...rules() });
  }
  // The card comes with a finished profile (/profile). Older cards stay saved
  // (and keep collecting from payments) but are locked until it's finished.
  if (!profile.loyalty || !isComplete(profile.details)) {
    return Response.json({ member: false, signedIn: true, needsProfile: !isComplete(profile.details), ...rules() });
  }
  return Response.json(view(profile), { headers: { 'Cache-Control': 'no-store' } });
}

/**
 * { action: 'join' }             — guest joins (this is also their consent to a profile)
 * { action: 'claim', claim }     — adds what this phone paid before its guest signed in
 * { action: 'demo-spend', amount } — DEMO ONLY: adds a pretend bill (on unless LOYALTY_DEMO=off; never when ordering is live)
 * { action: 'personal', personal } — guest saves the back of their card (name, birthday, socials)
 * { action: 'design', design }   — guest picks how their card looks (lib/cardDesigns)
 * { action: 'scratch' }          — guest opens an unlocked gift, revealing a reward
 * { action: 'redeem', pin }      — staff marks a reward as used
 *
 * Spend is never added here: it comes only from app payments (lib/loyalty creditPayment).
 */
export async function POST(request: Request) {
  await loadOrderingMode();
  let body: { action?: unknown; pin?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const jar = await cookies();
  const existing = await load();
  // The card belongs to a Google account, so every action needs one.
  if (!existing?.account) {
    return Response.json({ error: 'Sign in with Google to use the loyalty card.' }, { status: 401 });
  }

  if (body.action === 'join') {
    if (!isComplete(existing.details)) {
      return Response.json({ error: 'Finish your profile to get the card.', needsProfile: true }, { status: 409 });
    }
    // Joining the card means agreeing to us keeping a profile on this phone.
    jar.set(CONSENT_COOKIE, 'yes', { sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: YEAR, path: '/' });
    const card = await guestStore.update(existing.id, profile => {
      profile.loyalty ??= newCard();
      return view(profile);
    });
    return Response.json(card);
  }

  const id = existing.id;
  if (!isComplete(existing.details)) {
    return Response.json({ error: 'Finish your profile to use the card.', needsProfile: true }, { status: 409 });
  }

  if (body.action === 'claim') {
    const code = claimCode((body as { claim?: unknown }).claim);
    if (!code) return Response.json({ error: 'Nothing to add.' }, { status: 400 });
    if (!existing.loyalty) return Response.json({ error: 'Join the loyalty card first.' }, { status: 400 });
    const added = await claimPayments(id, code);
    const now = await guestStore.get(id);
    return Response.json({ added: added / 100, card: view(now ?? existing) });
  }

  if (body.action === 'demo-spend') {
    if (!demoEnabled()) return Response.json({ error: 'Not available.' }, { status: 404 });
    const rupees = Number((body as { amount?: unknown }).amount);
    if (!(rupees >= 1 && rupees <= 50000)) return Response.json({ error: 'Enter a bill between ₹1 and ₹50,000.' }, { status: 400 });
    const ref = `demo-${randomUUID()}`;
    return change(id, (card, profile) => {
      addSpend(card, Math.round(rupees * 100), ref);
      return { card: view(profile) };
    });
  }

  if (body.action === 'personal') {
    const personal = cleanPersonal((body as { personal?: unknown }).personal);
    if (typeof personal === 'string') return Response.json({ error: personal }, { status: 400 });
    const birthday = (body as { personal?: { birthday?: unknown } }).personal?.birthday;
    return change(id, (card, profile) => {
      // Same birthday as the profile journey. Pages opened before this change send text here: ignored.
      if (birthday && typeof birthday === 'object') {
        const error = applyDetails(profile, { birthday });
        if (error) return { error, status: 400 };
      }
      card.personal = personal;
      return { card: view(profile) };
    });
  }

  if (body.action === 'design') {
    const design = (body as { design?: unknown }).design;
    if (!isCardDesign(design)) return Response.json({ error: 'Pick one of the card designs.' }, { status: 400 });
    return change(id, (card, profile) => {
      card.design = design;
      return { card: view(profile) };
    });
  }

  if (body.action === 'scratch') {
    const at = new Date().toISOString();
    return change(id, (card, profile) => {
      if ((card.giftsToOpen ?? 0) < 1) return { error: 'No gift to open yet.', status: 409 };
      card.giftsToOpen = (card.giftsToOpen ?? 0) - 1;
      card.rewardsAvailable += 1;
      card.history.push({ type: 'scratch', at });
      card.history = card.history.slice(-200);
      return { card: view(profile) };
    });
  }

  if (body.action !== 'redeem') {
    return Response.json({ error: 'Unknown action.' }, { status: 400 });
  }
  if (!process.env.LOYALTY_STAFF_PIN) {
    return Response.json({ error: 'Staff PIN is not set up yet.' }, { status: 503 });
  }

  const now = Date.now();
  const recent = (failures.get(id) ?? []).filter(t => now - t < LOCK_WINDOW_MS);
  if (recent.length >= 5) {
    return Response.json({ error: 'Too many wrong PINs. Try again in 15 minutes.' }, { status: 429 });
  }
  if (!pinMatches(body.pin)) {
    failures.set(id, [...recent, now]);
    return Response.json({ error: 'Wrong staff PIN.' }, { status: 403 });
  }
  failures.delete(id);

  const at = new Date(now).toISOString();
  return change(id, (card, profile) => {
    if (card.rewardsAvailable < 1) return { error: 'No reward to redeem yet.', status: 409 };
    card.rewardsAvailable -= 1;
    card.rewardsRedeemed += 1;
    card.history.push({ type: 'redeem', at });
    card.history = card.history.slice(-200);
    return { card: view(profile) };
  });
}
