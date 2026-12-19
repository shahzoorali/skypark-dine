import type { Metadata } from 'next';
import { requireOwner } from '@/lib/owner/auth';
import { bootstrapOwners, listAdmins } from '@/lib/owner/admins';
import { OwnerNav } from '@/components/OwnerNav';
import { AddAdmin, AdminRow } from '@/components/OwnerAdmins';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admins — SKYPARK CAFE', robots: { index: false, follow: false } };

const when = (iso?: string) =>
  iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'never';

export default async function OwnerAdminsPage() {
  const admin = await requireOwner('owner');
  const users = await listAdmins(true);
  const fixed = bootstrapOwners();
  return (
    <main className="app owner">
      <OwnerNav admin={admin} active="/owner/admins" />
      <section className="owner__card">
        <h2 className="owner__h2">Admins <span className="owner__count">{users.length}</span></h2>
        <p className="owner__fine">People sign in with Google at /owner/login. Removing someone signs them out within 30 seconds.</p>
        <ul className="oadmin__list">
          {users.map(u => (
            <li key={u.email} className="oadmin__item">
              <div>
                <strong>{u.name ?? u.email}</strong>
                <span className="owner__muted">{u.name ? `${u.email} · ` : ''}last sign-in {when(u.lastSignInAt)}{fixed.includes(u.email) ? ' · set on the server' : ''}</span>
              </div>
              <AdminRow email={u.email} role={u.role} locked={fixed.includes(u.email) || u.email === admin.email} />
            </li>
          ))}
        </ul>
      </section>
      <section className="owner__card">
        <h2 className="owner__h2">Add someone</h2>
        <AddAdmin />
      </section>
    </main>
  );
}
