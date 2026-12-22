import type { Metadata } from 'next';
import { requireOwner } from '@/lib/owner/auth';
import { liveBlockers, loadOrderingMode, orderingMode } from '@/lib/orderingMode';
import { RADIUS, loadGeoLock, staffCode } from '@/lib/geoLock';
import { allSessions } from '@/lib/orders/store';
import { person, when } from '@/lib/owner/format';
import { GeoLockCard, ModeCard } from '@/components/admin/Ordering';
import { Page } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'Ordering — Skypark admin', robots: { index: false, follow: false } };

export default async function ModePage() {
  const admin = await requireOwner('manager');
  const setting = await loadOrderingMode(true);
  const mode = orderingMode();
  const geo = await loadGeoLock(true);
  const open = (await allSessions()).filter(s => s.status !== 'closed');
  const count = (m: string) => open.filter(s => (s.mode ?? mode) === m).length;
  const canSave = admin.role === 'owner';
  return (
    <Page narrow title="Ordering" sub={canSave ? 'Whether guests can order, and from where.' : 'Whether guests can order, and from where. Only owners can change this.'}>
      <ModeCard current={mode} canSave={canSave} blockers={liveBlockers()} open={{ mock: count('mock'), live: count('live') }}
        changed={setting.mode ? `Changed ${when(setting.updatedAt)} by ${person(setting.updatedBy)}` : 'Set on the server'} />
      <GeoLockCard current={{ on: geo.on, lat: geo.lat, lng: geo.lng, radius: geo.radius }} code={staffCode(geo)} canSave={canSave} min={RADIUS.min} max={RADIUS.max} />
    </Page>
  );
}
