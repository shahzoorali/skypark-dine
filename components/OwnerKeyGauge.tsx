import { liveKeyExpiry } from '@/lib/live';

/** Days left on the AppSync Events key that powers live table sync. */
export function KeyExpiryGauge() {
  const { date, daysLeft } = liveKeyExpiry();
  const level = daysLeft <= 30 ? 'bad' : daysLeft <= 60 ? 'warn' : 'ok';
  const pct = Math.max(0, Math.min(100, (daysLeft / 365) * 100));
  const when = new Date(`${date}T00:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
  return (
    <section className={`owner__card keygauge keygauge--${level}`} aria-label="AppSync API key expiry">
      <h2 className="owner__h2">AppSync API key expires <span className="owner__muted">· {when}</span></h2>
      <div className="keygauge__track" role="meter" aria-valuemin={0} aria-valuemax={365} aria-valuenow={Math.max(0, daysLeft)}>
        <span className="keygauge__fill" style={{ width: `${pct}%` }} />
      </div>
      <p className="keygauge__days">{daysLeft > 0 ? `${daysLeft} day${daysLeft === 1 ? '' : 's'} left` : 'Expired: live table sync has stopped (ordering still works)'}</p>
      {level !== 'ok' ? <p className="owner__fine">Renew now: <code>aws appsync create-api-key</code> for API skypark-dine-live, put it in LIVE_EVENTS_API_KEY on Amplify, update the expiry date, redeploy.</p> : null}
    </section>
  );
}
