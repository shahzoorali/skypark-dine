import { NextResponse } from 'next/server';
import { OWNER_COOKIE, currentAdmin } from '@/lib/owner/auth';
import { logAdmin } from '@/lib/owner/log';

export async function POST() {
  const admin = await currentAdmin();
  if (admin) await logAdmin(admin.email, 'signed out');
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(OWNER_COOKIE);
  return response;
}
