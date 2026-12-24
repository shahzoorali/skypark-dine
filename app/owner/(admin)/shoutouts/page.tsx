import type { Metadata } from 'next';
import { ShoutoutButton, WallSwitch } from '@/components/admin/actions';
import { AutoRefresh } from '@/components/admin/client';
import { Empty, Notice, Page, Pill } from '@/components/admin/ui';
import { atLeast } from '@/lib/owner/admins';
import { requireOwner } from '@/lib/owner/auth';
import { nowIso, person, when } from '@/lib/owner/format';
import { adminWall } from '@/lib/shoutouts';

export const metadata: Metadata = { title: 'Shoutouts — Skypark admin', robots: { index: false, follow: false } };

export default async function ShoutoutsPage() {
  const admin = await requireOwner('staff');
  const { closed, list } = await adminWall();
  return (
    <Page narrow title="Shoutouts" sub="Messages show on the home page as soon as guests send them, for 24 hours. Hide any that don’t belong. All are deleted after 7 days." actions={atLeast(admin.role, 'manager') ? <WallSwitch closed={Boolean(closed)} /> : undefined}>
      <AutoRefresh seconds={15} at={nowIso()} />
      {closed ? <Notice tone="warn">The wall is closed. Guests can’t see it or post.</Notice> : null}
      {list.length ? (
        <ul className="a-list--flush">
          {[...list].reverse().map(m => (
            <li key={m.id} style={{ padding: 18 }}>
              <div className="a-setting"><b style={{ fontWeight: 600 }}>{m.name}</b>{m.hidden ? <Pill>Hidden by {person(m.hidden.by)}</Pill> : null}</div>
              <p style={{ margin: '6px 0', overflowWrap: 'anywhere' }}>{m.text}</p>
              <p className="a-note">Table {m.table}, {when(m.at)}</p>
              <ShoutoutButton id={m.id} hidden={Boolean(m.hidden)} />
            </li>
          ))}
        </ul>
      ) : <Empty title="No shoutouts yet">Messages from guests land here.</Empty>}
    </Page>
  );
}
