/**
 * The profile journey a guest finishes before getting the loyalty card.
 *
 * Required: first and last name, birthday (day + month), gender, a checked phone,
 * and following @skyparkcafe on Instagram (config/loyalty.ts followRequired; the
 * guest's word, as Instagram has no way for a website to check).
 * Phone check: if the number is on WhatsApp (our wa.skyparkcafe.in service; no
 * message is sent) it is accepted; otherwise we text a 6-digit code (AWS SNS).
 * SMS_MODE=aws sends real texts; anything else shows the code on screen (test).
 */
import { createHash, randomInt } from 'node:crypto';
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/max';
import type { DayMonth, GuestProfile, ProfileDetails } from '@/lib/guests';
import { newCard } from '@/lib/loyalty';
import { isComplete } from '@/lib/profileCore';
import { cleanSocial } from '@/lib/socials';

export { isComplete };

export const DIETS = ['Vegetarian', 'Eggetarian', 'Non-vegetarian', 'Jain', 'Vegan'] as const;
export const ALLERGIES = ['Nuts', 'Peanuts', 'Dairy', 'Gluten', 'Eggs', 'Soy', 'Shellfish', 'Sesame'] as const;
export const FOUND_VIA = ['Instagram', 'A friend', 'Walked past', 'Google / Maps', 'Zomato / Swiggy', 'An event', 'Other'] as const;

const RESEND_MS = 30_000;
const CODE_TTL_MS = 10 * 60_000;
const MAX_SENDS_PER_HOUR = 3;
const MAX_TRIES = 5;

export type Country = { code: string; name: string; dial: string; flag: string };

/** Every country with its flag and calling code, India first. */
export function countries(): Country[] {
  const names = new Intl.DisplayNames(['en'], { type: 'region' });
  const flag = (cc: string) => String.fromCodePoint(...[...cc].map(c => 0x1f1e6 + c.charCodeAt(0) - 65));
  const list = getCountries().map(code => ({ code, name: names.of(code) ?? code, dial: `+${getCountryCallingCode(code)}`, flag: flag(code) }));
  list.sort((a, b) => (a.code === 'IN' ? -1 : b.code === 'IN' ? 1 : a.name.localeCompare(b.name)));
  return list;
}


/** First / last name from Google, to start the guest off (they still confirm both). */
export function prefill(profile: GuestProfile) {
  const parts = (profile.account?.name ?? '').trim().split(/\s+/).filter(Boolean);
  return { firstName: parts[0] ?? '', lastName: parts.slice(1).join(' ') };
}

/** The card is made the moment the required part is finished. */
export function ensureCard(profile: GuestProfile) {
  const d = profile.details;
  if (!isComplete(d)) return;
  d!.completedAt ??= new Date().toISOString();
  profile.loyalty ??= newCard();
  const card = profile.loyalty;
  card.personal ??= {};
  card.personal.name ||= `${d!.firstName} ${d!.lastName}`;
}

// ── Validation ──

const name = (v: unknown) => {
  if (typeof v !== 'string') return null;
  const s = v.normalize('NFC').replace(/\s+/g, ' ').trim();
  return s.length >= 1 && s.length <= 40 && /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u.test(s) ? s : null;
};
const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const dayMonth = (v: unknown): DayMonth | null => {
  const o = v as { day?: unknown; month?: unknown } | null;
  const day = Number(o?.day), month = Number(o?.month);
  return Number.isInteger(month) && month >= 1 && month <= 12 && Number.isInteger(day) && day >= 1 && day <= DAYS[month - 1] ? { day, month } : null;
};
const oneOf = <T extends readonly string[]>(list: T, v: unknown) => (list as readonly unknown[]).includes(v) ? (v as T[number]) : null;

/** Applies the posted fields; returns an error message or null. Phone is never set here. */
export function applyDetails(profile: GuestProfile, raw: Record<string, unknown>): string | null {
  const d: ProfileDetails = (profile.details ??= {});
  const now = new Date().toISOString();
  if ('firstName' in raw || 'lastName' in raw) {
    const f = name(raw.firstName), l = name(raw.lastName);
    if (!f || !l) return 'Please enter your first and last name (letters only).';
    d.firstName = f; d.lastName = l;
  }
  if ('birthday' in raw) {
    const b = dayMonth(raw.birthday);
    if (!b) return 'Please pick your birthday.';
    d.birthday = b;
  }
  if ('gender' in raw) {
    if (raw.gender !== 'male' && raw.gender !== 'female') return 'Please pick one.';
    d.gender = raw.gender;
  }
  if ('instagram' in raw) {
    const { handle, error } = cleanSocial('instagram', raw.instagram);
    if (error) return error;
    if (!handle) return 'Please add your Instagram name.';
    if (handle.toLowerCase() === 'skyparkcafe') return 'That’s us! Please add your own Instagram name.';
    if (raw.follows !== true) return 'Please follow @skyparkcafe first.';
    d.instagram = { handle, followSaidAt: now };
  }
  if ('extras' in raw) {
    const x = (raw.extras ?? {}) as Record<string, unknown>;
    d.offersConsent = { yes: x.offers === true, at: now };
    d.diet = oneOf(DIETS, x.diet) ?? undefined;
    d.allergies = Array.isArray(x.allergies) ? [...new Set(x.allergies.map(a => oneOf(ALLERGIES, a)).filter(a => a !== null) as string[])] : undefined;
    d.anniversary = x.anniversary ? dayMonth(x.anniversary) ?? undefined : undefined;
    d.foundVia = oneOf(FOUND_VIA, x.foundVia) ?? undefined;
    d.extrasAt = now;
  }
  return null;
}

// ── Phone ──

export function parsePhone(country: unknown, number: unknown): { country: CountryCode; e164: string } | null {
  if (typeof country !== 'string' || typeof number !== 'string' || !(getCountries() as string[]).includes(country)) return null;
  const p = parsePhoneNumberFromString(number.slice(0, 30), country as CountryCode);
  return p?.isValid() ? { country: (p.country ?? country) as CountryCode, e164: p.number } : null;
}

const hash = (id: string, code: string) => createHash('sha256').update(`${id}:${code}`).digest('hex');
export const smsLive = () => process.env.SMS_MODE === 'aws';

/** true / false from wa.skyparkcafe.in; null when it can't say (not set up, down, busy). */
export async function onWhatsApp(e164: string): Promise<boolean | null> {
  const url = process.env.WA_CHECK_URL, token = process.env.WA_CHECK_TOKEN;
  if (!url || !token) return null;
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/check`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ phone: e164 }),
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data.onWhatsApp === 'boolean' ? data.onWhatsApp : null;
  } catch {
    return null;
  }
}

/** Starts a code for this number: checks limits, stores its hash, returns the code to send. */
export function newCode(profile: GuestProfile, country: string, e164: string): { code: string } | { error: string; wait?: number } {
  const now = Date.now();
  const prev = profile.phoneCheck;
  const sentAt = (prev?.sentAt ?? []).filter(t => now - Date.parse(t) < 3600_000);
  const last = sentAt.length ? Date.parse(sentAt[sentAt.length - 1]) : 0;
  if (now - last < RESEND_MS) return { error: 'Please wait a moment before asking again.', wait: Math.ceil((RESEND_MS - (now - last)) / 1000) };
  if (sentAt.length >= MAX_SENDS_PER_HOUR) return { error: 'Too many codes. Please try again in an hour.' };
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  profile.phoneCheck = {
    country, e164, codeHash: hash(profile.id, code), expiresAt: new Date(now + CODE_TTL_MS).toISOString(),
    tries: 0, sentAt: [...sentAt, new Date(now).toISOString()],
  };
  return { code };
}

export function checkCode(profile: GuestProfile, code: unknown): string | null {
  const pc = profile.phoneCheck;
  if (!pc) return 'Ask for a code first.';
  if (Date.now() > Date.parse(pc.expiresAt)) return 'That code has expired. Ask for a new one.';
  if (pc.tries >= MAX_TRIES) return 'Too many tries. Ask for a new code.';
  pc.tries += 1;
  if (typeof code !== 'string' || hash(profile.id, code.replace(/\D/g, '')) !== pc.codeHash) return 'That code isn’t right.';
  return null;
}

export function markVerified(profile: GuestProfile, country: string, e164: string, via: 'whatsapp' | 'sms' | 'test') {
  (profile.details ??= {}).phone = { country, e164, verifiedVia: via, verifiedAt: new Date().toISOString() };
  delete profile.phoneCheck;
  ensureCard(profile);
}

let sns: SNSClient | undefined;
export async function sendSms(e164: string, code: string): Promise<void> {
  sns ??= new SNSClient({ region: process.env.SMS_REGION || 'us-east-1' });
  const attrs: Record<string, { DataType: string; StringValue: string }> = {
    'AWS.SNS.SMS.SMSType': { DataType: 'String', StringValue: 'Transactional' },
  };
  // India (DLT): set these once the sender ID and template are registered.
  if (process.env.SMS_SENDER_ID) attrs['AWS.SNS.SMS.SenderID'] = { DataType: 'String', StringValue: process.env.SMS_SENDER_ID };
  if (process.env.SMS_DLT_ENTITY_ID) attrs['AWS.MM.SMS.EntityId'] = { DataType: 'String', StringValue: process.env.SMS_DLT_ENTITY_ID };
  if (process.env.SMS_DLT_TEMPLATE_ID) attrs['AWS.MM.SMS.TemplateId'] = { DataType: 'String', StringValue: process.env.SMS_DLT_TEMPLATE_ID };
  await sns.send(new PublishCommand({
    PhoneNumber: e164,
    Message: `${code} is your Skypark Cafe verification code. It expires in 10 minutes.`,
    MessageAttributes: attrs,
  }));
}
