import type { Metadata } from 'next';
import { Wordmark } from '@/components/Wordmark';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/OwnerControls';
import { isOwner, ownerConfigured } from '@/lib/owner/auth';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Owner sign-in — SKYPARK CAFE', robots: { index: false, follow: false } };

export default async function OwnerLoginPage() {
  if (await isOwner()) redirect('/owner');
  return (
    <main className="app owner owner--login">
      <h1 className="owner__title"><Wordmark height={34} /> owner</h1>
      {ownerConfigured() ? (
        <LoginForm />
      ) : (
        <p className="order__error">
          The owner dashboard is not set up yet. Add OWNER_PASSWORD (at least 8 characters) to the server’s environment and restart.
        </p>
      )}
    </main>
  );
}
