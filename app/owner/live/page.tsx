import type { Metadata } from 'next';
import { requireOwner } from '@/lib/owner/auth';
import { dashboardData } from '@/lib/owner/stats';
import { AutoRefresh } from '@/components/OwnerControls';
import { OwnerNav } from '@/components/OwnerNav';
import { LiveTables } from '@/components/OwnerLive';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Live tables — SKYPARK CAFE', robots: { index: false, follow: false } };

export default async function OwnerLivePage() {
  const admin = await requireOwner('staff');
  const d = await dashboardData({ history: false });
  return (
    <main className="app owner">
      <AutoRefresh />
      <OwnerNav admin={admin} active="/owner/live" />
      <LiveTables d={d} links={admin.role !== 'staff'} />
      <p className="owner__fine">Updates every 30 s. Closing a table here clears it in the app only, not in PetPooja.</p>
    </main>
  );
}
