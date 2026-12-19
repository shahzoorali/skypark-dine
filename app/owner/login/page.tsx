import type { Metadata } from 'next';
import { Wordmark } from '@/components/Wordmark';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/OwnerControls';
import { currentAdmin, ownerConfigured } from '@/lib/owner/auth';
import { googleConfigured } from '@/lib/googleAuth';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Owner sign-in — SKYPARK CAFE', robots: { index: false, follow: false } };

const ERRORS: Record<string, string> = {
  'not-admin': 'That Google account isn’t on the admin list. Ask an owner to add you.',
  failed: 'Google sign-in didn’t finish. Please try again.',
  setup: 'Google sign-in is not set up on the server.',
};

type Props = { searchParams: Promise<{ error?: string }> };

export default async function OwnerLoginPage({ searchParams }: Props) {
  const admin = await currentAdmin();
  if (admin) redirect(admin.role === 'staff' ? '/owner/live' : '/owner');
  const error = ERRORS[(await searchParams).error ?? ''];
  return (
    <main className="app owner owner--login">
      <h1 className="owner__title"><Wordmark height={34} /> admin</h1>
      {error ? <p className="order__error" role="alert">{error}</p> : null}
      {googleConfigured() ? (
        <a className="owner-login__google" href="/api/owner/google">
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
          Sign in with Google
        </a>
      ) : null}
      {ownerConfigured() ? (
        <details className="owner-login__alt" open={!googleConfigured()}>
          <summary>Use the shared password instead</summary>
          <LoginForm />
        </details>
      ) : null}
      {!googleConfigured() && !ownerConfigured() ? (
        <p className="order__error">Admin sign-in is not set up. Add GOOGLE_CLIENT_ID/SECRET and ADMIN_EMAILS (or OWNER_PASSWORD) on the server.</p>
      ) : null}
    </main>
  );
}
