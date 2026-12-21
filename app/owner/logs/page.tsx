import type { Metadata } from 'next';
import { requireOwner } from '@/lib/owner/auth';
import { OwnerNav } from '@/components/OwnerNav';
import { debugUntil, loadDebug } from '@/lib/debug';
import { LogViewer } from '@/components/OwnerLogs';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Server logs — SKYPARK CAFE', robots: { index: false, follow: false } };

export default async function LogsPage() {
  const admin = await requireOwner('owner');
  const until = debugUntil(await loadDebug(true));
  return (
    <main className="app owner">
      <OwnerNav admin={admin} active="/owner/logs" />
      <header className="owner__head">
        <div>
          <h1 className="owner__title">Server logs</h1>
          <p className="owner__sub">For the development phase. Reads the live server log from AWS CloudWatch.</p>
        </div>
      </header>
      <LogViewer until={until ?? null} />
    </main>
  );
}
