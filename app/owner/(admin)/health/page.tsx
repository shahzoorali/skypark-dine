import type { Metadata } from 'next';
import { requireOwner } from '@/lib/owner/auth';
import { liveKeyExpiry } from '@/lib/live';
import { day, plural } from '@/lib/owner/format';
import { HealthPanel } from '@/components/admin/Health';
import { Card, Pill } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'Health — Skypark admin', robots: { index: false, follow: false } };

export default async function HealthPage() {
  await requireOwner('manager');
  const { date, daysLeft } = liveKeyExpiry();
  const tone = daysLeft <= 30 ? 'bad' : daysLeft <= 60 ? 'warn' : 'ok';
  return (
    <HealthPanel>
      {/* Days left on the AppSync Events key that keeps phones at a table in step. */}
      <Card title="Live table sync key" side={<Pill tone={tone}>{daysLeft > 0 ? `${plural(daysLeft, 'day')} left` : 'Expired'}</Pill>}>
        <p className="a-dim">{daysLeft > 0 ? `Runs out on ${day(`${date}T00:00:00+05:30`)}.` : 'Phones at one table no longer update each other at once. Ordering still works.'}</p>
        {tone !== 'ok' ? <p className="a-note">To renew: run <code>aws appsync create-api-key</code> for skypark-dine-live, put the key in LIVE_EVENTS_API_KEY and its date in LIVE_EVENTS_KEY_EXPIRES on Amplify, then redeploy.</p> : null}
      </Card>
    </HealthPanel>
  );
}
