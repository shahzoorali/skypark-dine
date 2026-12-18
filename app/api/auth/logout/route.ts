import { cookies } from 'next/headers';
import { GUEST_COOKIE } from '@/lib/guests';

/** Signs out on this phone: the profile stays on the account, the phone forgets it. */
export async function POST() {
  (await cookies()).delete(GUEST_COOKIE);
  return Response.json({ ok: true });
}
