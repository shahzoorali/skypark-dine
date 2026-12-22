import type { Metadata } from 'next';
import { requireOwner } from '@/lib/owner/auth';
import { debugUntil, loadDebug } from '@/lib/debug';
import { when } from '@/lib/owner/format';
import { DebugSwitch, LogViewer } from '@/components/admin/Logs';
import { Page } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'Server logs — Skypark admin', robots: { index: false, follow: false } };

export default async function LogsPage() {
  await requireOwner('owner');
  const until = debugUntil(await loadDebug(true)); // undefined once it has run out
  return (
    <Page title="Server logs" sub="For whoever is fixing a problem. Read live from AWS.">
      <DebugSwitch on={Boolean(until)} until={until ? when(until) : undefined} />
      {until ? <LogViewer /> : null}
    </Page>
  );
}
