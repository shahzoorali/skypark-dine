import type { Metadata } from 'next';
import { requireOwner } from '@/lib/owner/auth';
import { readLog } from '@/lib/owner/log';
import { OwnerNav } from '@/components/OwnerNav';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin log — SKYPARK CAFE', robots: { index: false, follow: false } };

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default async function OwnerLogPage() {
  const admin = await requireOwner('owner');
  const entries = await readLog(14);
  return (
    <main className="app owner">
      <OwnerNav admin={admin} active="/owner/log" />
      <section className="owner__card">
        <h2 className="owner__h2">Admin log — last 14 days</h2>
        {entries.length ? (
          <ul className="olog">
            {entries.map((e, i) => (
              <li key={i}>
                <span className="owner__muted">{when(e.at)}</span>
                <span><strong>{e.by === 'password' ? 'Shared password' : e.by}</strong> {e.action}{e.detail ? <span className="owner__muted"> — {e.detail}</span> : null}</span>
              </li>
            ))}
          </ul>
        ) : <p className="owner__fine">Nothing yet.</p>}
      </section>
    </main>
  );
}
