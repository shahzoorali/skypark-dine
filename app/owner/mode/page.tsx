import type { Metadata } from 'next';
import { requireOwner } from '@/lib/owner/auth';
import { OwnerNav } from '@/components/OwnerNav';
import { ModeSwitch } from '@/components/OwnerMode';
import { envMode, liveBlockers, loadOrderingMode, orderingMode } from '@/lib/orderingMode';
import { RADIUS, loadGeoLock, staffCode } from '@/lib/geoLock';
import { GeoLockSwitch } from '@/components/OwnerGeoLock';
import { allSessions } from '@/lib/orders/store';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Ordering mode — SKYPARK CAFE', robots: { index: false, follow: false } };

const when = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : undefined);

export default async function OwnerModePage() {
  const admin = await requireOwner('manager');
  const setting = await loadOrderingMode(true);
  const mode = orderingMode();
  const geo = await loadGeoLock(true);
  const open = (await allSessions()).filter(s => s.status !== 'closed');
  const byMode = (m: string) => open.filter(s => (s.mode ?? mode) === m).length;
  return (
    <main className="app owner">
      <OwnerNav admin={admin} active="/owner/mode" />
      <header className="owner__head">
        <div>
          <h1 className="owner__title">Ordering mode</h1>
          <p className="owner__sub">
            {setting.mode ? `Switched to ${setting.mode} ${when(setting.updatedAt)} by ${setting.updatedBy}.` : `Never switched here — using the Amplify setting ORDERING_MODE (${envMode()}).`}
          </p>
        </div>
      </header>
      <ModeSwitch
        current={mode}
        canSave={admin.role === 'owner'}
        blockers={liveBlockers()}
        openTables={{ mock: byMode('mock'), live: byMode('live') }}
      />
      <GeoLockSwitch
        current={{ on: geo.on, lat: geo.lat, lng: geo.lng, radius: geo.radius }}
        code={staffCode(geo)}
        canSave={admin.role === 'owner'}
        min={RADIUS.min}
        max={RADIUS.max}
      />
    </main>
  );
}
