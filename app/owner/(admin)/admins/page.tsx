import type { Metadata } from 'next';
import { requireOwner } from '@/lib/owner/auth';
import { bootstrapOwners, listAdmins } from '@/lib/owner/admins';
import { when } from '@/lib/owner/format';
import { AddPerson, PersonRole } from '@/components/admin/Team';
import { Card, Page } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'Team — Skypark admin', robots: { index: false, follow: false } };

export default async function TeamPage() {
  const admin = await requireOwner('owner');
  const users = await listAdmins(true);
  const fixed = bootstrapOwners();
  return (
    <Page narrow title="Team" sub="People who can open this admin. They sign in with Google. Someone you remove is signed out within 30 seconds.">
      <Card title="Add someone"><AddPerson taken={users.map(u => u.email)} /></Card>
      <Card title="People" side={String(users.length)}>
        <ul className="a-list">
          {users.map(u => (
            <li key={u.email} className="a-item">
              <span><b>{u.name ?? u.email}</b><span className="a-item__sub">{u.name ? `${u.email}, ` : ''}{u.lastSignInAt ? `last signed in ${when(u.lastSignInAt)}` : 'hasn’t signed in yet'}</span></span>
              <PersonRole email={u.email} name={u.name ?? u.email} role={u.role} locked={u.email === admin.email ? 'You' : fixed.includes(u.email) ? 'Set on the server' : undefined} />
            </li>
          ))}
        </ul>
      </Card>
    </Page>
  );
}
