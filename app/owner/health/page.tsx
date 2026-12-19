import type { Metadata } from 'next';
import { requireOwner } from '@/lib/owner/auth';
import { OwnerNav } from '@/components/OwnerNav';
import { HealthPanel } from '@/components/OwnerHealth';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Health — SKYPARK CAFE', robots: { index: false, follow: false } };

export default async function OwnerHealthPage() {
  const admin = await requireOwner('manager');
  return (
    <main className="app owner">
      <OwnerNav admin={admin} active="/owner/health" />
      <HealthPanel />
    </main>
  );
}
