import { cookies } from 'next/headers';
import { GUEST_COOKIE, guestStore, type GuestProfile } from '@/lib/guests';
import {
  applyDetails, checkCode, ensureCard, isComplete, markVerified, newCode, onWhatsApp, parsePhone, prefill, sendSms, smsLive,
} from '@/lib/profile';
import { takeLookup } from '@/lib/profileCore';

export const dynamic = 'force-dynamic';

async function signedIn(): Promise<GuestProfile | undefined> {
  const id = (await cookies()).get(GUEST_COOKIE)?.value;
  const profile = id ? await guestStore.get(id) : undefined;
  return profile?.account ? profile : undefined;
}

function view(profile: GuestProfile) {
  const d = profile.details ?? {};
  return {
    signedIn: true,
    complete: isComplete(d),
    prefill: prefill(profile),
    details: {
      firstName: d.firstName, lastName: d.lastName, birthday: d.birthday, gender: d.gender,
      phone: d.phone ? { country: d.phone.country, e164: d.phone.e164, verifiedVia: d.phone.verifiedVia } : undefined,
      instagram: d.instagram?.handle,
      offers: d.offersConsent?.yes, diet: d.diet, allergies: d.allergies, anniversary: d.anniversary, foundVia: d.foundVia,
      extrasDone: !!d.extrasAt,
    },
    hasCard: !!profile.loyalty,
  };
}

export async function GET() {
  const profile = await signedIn();
  if (!profile) return Response.json({ signedIn: false });
  return Response.json(view(profile), { headers: { 'Cache-Control': 'no-store' } });
}

/**
 * { action: 'save', ...fields }               — names / birthday / gender / instagram + follows / extras
 * { action: 'phone-start', country, number }  — on WhatsApp: accepted; otherwise an SMS code
 * { action: 'phone-verify', code }
 */
export async function POST(request: Request) {
  const profile = await signedIn();
  if (!profile) return Response.json({ error: 'Please sign in with Google first.' }, { status: 401 });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return Response.json({ error: 'Invalid request.' }, { status: 400 }); }

  if (body.action === 'save') {
    const out = await guestStore.update(profile.id, p => {
      const error = applyDetails(p, body);
      if (error) return { error };
      ensureCard(p);
      return { view: view(p) };
    });
    if (!out || 'error' in out) return Response.json({ error: out?.error ?? 'Something went wrong.' }, { status: 400 });
    return Response.json(out.view);
  }

  if (body.action === 'phone-start') {
    const phone = parsePhone(body.country, body.number);
    if (!phone) return Response.json({ error: 'That number doesn’t look right for this country.' }, { status: 400 });
    if (profile.details?.phone?.e164 === phone.e164) return Response.json({ status: 'verified', via: profile.details.phone.verifiedVia, profile: view(profile) });

    // On WhatsApp → accepted with no code (and no message sent).
    // Capped per guest per hour so nobody can use us to probe numbers.
    const mayLookUp = await guestStore.update(profile.id, p => takeLookup(p));
    if (mayLookUp && await onWhatsApp(phone.e164)) {
      const v = await guestStore.update(profile.id, p => { markVerified(p, phone.country, phone.e164, 'whatsapp'); return view(p); });
      return Response.json({ status: 'verified', via: 'whatsapp', profile: v });
    }

    const out = await guestStore.update(profile.id, p => newCode(p, phone.country, phone.e164));
    if (!out || 'error' in out) return Response.json({ error: out?.error ?? 'Something went wrong.', wait: out && 'wait' in out ? out.wait : undefined }, { status: 429 });
    if (!smsLive()) return Response.json({ status: 'code-sent', to: phone.e164, testCode: out.code });
    try {
      await sendSms(phone.e164, out.code);
    } catch (error) {
      console.error('[profile] SMS failed', error);
      return Response.json({ error: 'We couldn’t text that number. Please check it and try again.' }, { status: 502 });
    }
    return Response.json({ status: 'code-sent', to: phone.e164 });
  }

  if (body.action === 'phone-verify') {
    const out = await guestStore.update(profile.id, p => {
      const error = checkCode(p, body.code);
      if (error) return { error };
      const pc = p.phoneCheck!;
      markVerified(p, pc.country, pc.e164, smsLive() ? 'sms' : 'test');
      return { view: view(p) };
    });
    if (!out || 'error' in out) return Response.json({ error: out?.error ?? 'Something went wrong.' }, { status: 400 });
    return Response.json({ status: 'verified', via: 'sms', profile: out.view });
  }

  return Response.json({ error: 'Unknown action.' }, { status: 400 });
}
