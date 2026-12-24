import { loyalty } from '@/config/loyalty';
import type { GuestProfile, ProfileDetails } from '@/lib/guests';

/** Required part of the profile journey done? (Kept tiny: the loyalty API imports it on every call.) */
export function isComplete(d: ProfileDetails | undefined): boolean {
  // Members from before the Instagram step (completedAt) keep their card.
  const follows = !loyalty.followRequired || d?.instagram || d?.completedAt;
  return !!(d?.firstName && d.lastName && d.birthday && d.gender && d.phone && follows);
}

const LOOKUP_WINDOW_MS = 60 * 60_000;
export const MAX_LOOKUPS_PER_HOUR = 5;

/**
 * Counts a WhatsApp lookup for this guest. Returns false once they have used
 * their hourly allowance: then we skip WhatsApp and go straight to an SMS code
 * (which has its own limit), so nobody can probe numbers through us.
 */
export function takeLookup(profile: GuestProfile, now = Date.now()): boolean {
  const recent = (profile.waLookups ?? []).filter(t => now - Date.parse(t) < LOOKUP_WINDOW_MS);
  if (recent.length >= MAX_LOOKUPS_PER_HOUR) { profile.waLookups = recent; return false; }
  profile.waLookups = [...recent, new Date(now).toISOString()];
  return true;
}
