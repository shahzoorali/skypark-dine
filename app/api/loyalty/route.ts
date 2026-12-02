import { cookies } from 'next/headers';
import { createHash, timingSafeEqual } from 'node:crypto';
import { loyalty } from '@/config/loyalty';
import {
  CONSENT_COOKIE, GUEST_COOKIE, type GuestProfile, type LoyaltyCard,
  guestStore, memberCode, newProfile,
} from '@/lib/guests';

export const dynamic = 'force-dynamic';

const YEAR = 60 * 60 * 24 * 365;

// Wrong-PIN lockout per card (per instance): 5 tries per 15 minutes.
const failures = new Map<string, number[]>();
const LOCK_WINDOW_MS = 15 * 60 * 1000;

function view(profile: GuestProfile) {
  const card = profile.loyalty!;
  return {
    member: true,
    code: memberCode(profile),
    stamps: card.stamps,
    stampsForReward: loyalty.stampsForReward,
    rewardsAvailable: card.rewardsAvailable,
    rewardsRedeemed: card.rewardsRedeemed,
    reward: loyalty.reward,
    terms: loyalty.terms,
    joinedAt: card.joinedAt,
    lastStampAt: card.history.findLast(entry => entry.type === 'stamp')?.at,
  };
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
  const profile = await load();
  if (!profile?.loyalty) {
    return Response.json({ member: false, stampsForReward: loyalty.stampsForReward, reward: loyalty.reward, terms: loyalty.terms });
  }
  return Response.json(view(profile), { headers: { 'Cache-Control': 'no-store' } });
}

/**
 * { action: 'join' }             — guest joins (this is also their consent to a profile)
 * { action: 'stamp', pin }       — staff adds a visit stamp
 * { action: 'redeem', pin }      — staff marks a reward as used
 */
export async function POST(request: Request) {
  let body: { action?: unknown; pin?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const jar = await cookies();

  if (body.action === 'join') {
    let profile = await load();
    if (!profile) {
      profile = newProfile();
      jar.set(GUEST_COOKIE, profile.id, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: YEAR, path: '/' });
    }
    // Joining the card means agreeing to us keeping a profile on this phone.
    jar.set(CONSENT_COOKIE, 'yes', { sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: YEAR, path: '/' });
    profile.loyalty ??= { joinedAt: new Date().toISOString(), stamps: 0, rewardsAvailable: 0, rewardsRedeemed: 0, history: [] };
    await guestStore.save(profile);
    return Response.json(view(profile));
  }

  if (body.action !== 'stamp' && body.action !== 'redeem') {
    return Response.json({ error: 'Unknown action.' }, { status: 400 });
  }
  if (!process.env.LOYALTY_STAFF_PIN) {
    return Response.json({ error: 'Staff PIN is not set up yet.' }, { status: 503 });
  }

  const profile = await load();
  if (!profile?.loyalty) return Response.json({ error: 'Join the loyalty card first.' }, { status: 400 });

  const now = Date.now();
  const recent = (failures.get(profile.id) ?? []).filter(t => now - t < LOCK_WINDOW_MS);
  if (recent.length >= 5) {
    return Response.json({ error: 'Too many wrong PINs. Try again in 15 minutes.' }, { status: 429 });
  }
  if (!pinMatches(body.pin)) {
    failures.set(profile.id, [...recent, now]);
    return Response.json({ error: 'Wrong staff PIN.' }, { status: 403 });
  }
  failures.delete(profile.id);

  const card: LoyaltyCard = profile.loyalty;
  const at = new Date(now).toISOString();

  if (body.action === 'stamp') {
    const last = card.history.findLast(entry => entry.type === 'stamp');
    if (last && now - Date.parse(last.at) < loyalty.minHoursBetweenStamps * 60 * 60 * 1000) {
      return Response.json({ error: 'This card was already stamped for this visit.' }, { status: 409 });
    }
    card.stamps += 1;
    card.history.push({ type: 'stamp', at });
    if (card.stamps >= loyalty.stampsForReward) {
      card.stamps = 0;
      card.rewardsAvailable += 1;
      card.history.push({ type: 'reward', at });
    }
  } else {
    if (card.rewardsAvailable < 1) return Response.json({ error: 'No reward to redeem yet.' }, { status: 409 });
    card.rewardsAvailable -= 1;
    card.rewardsRedeemed += 1;
    card.history.push({ type: 'redeem', at });
  }
  card.history = card.history.slice(-100);
  await guestStore.save(profile);
  return Response.json(view(profile));
}
