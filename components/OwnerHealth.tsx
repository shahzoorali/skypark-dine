'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import type { HealthReport, Status } from '@/lib/owner/health';

const ICON: Record<Status, string> = { ok: '🟢', warn: '🟡', fail: '🔴', off: '⚪' };
const LABEL: Record<Status, string> = { ok: 'Working', warn: 'Check', fail: 'Down', off: 'Off' };

const when = (iso?: string) =>
  iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '—';

function useHealth(fresh: boolean) {
  const [report, setReport] = useState<HealthReport>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async (now: boolean) => {
    setBusy(true); setError('');
    try {
      const r = await fetch(`/api/owner/health${now ? '?fresh=1' : ''}`, { cache: 'no-store' });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `HTTP ${r.status}`);
      setReport(await r.json());
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }, []);
  useEffect(() => { load(fresh); }, [load, fresh]);
  return { report, busy, error, load };
}

/** Full health page: every service, settings present, build. */
export function HealthPanel() {
  const { report, busy, error, load } = useHealth(true);
  const bad = report?.checks.filter(c => c.status === 'fail').length ?? 0;
  return (
    <>
      <section className="owner__card">
        <div className="ohealth__head">
          <h2 className="owner__h2">{!report ? 'Checking every service…' : bad ? `${bad} problem${bad > 1 ? 's' : ''}` : 'All services answering'}</h2>
          <button className="owner__btn owner__btn--ok" disabled={busy} onClick={() => load(true)}>{busy ? 'Checking…' : 'Check again'}</button>
        </div>
        {report ? <p className="owner__fine">Checked {when(report.at)}</p> : null}
        {error ? <p className="order__error">{error}</p> : null}
        <ul className="ohealth__list">
          {(report?.checks ?? []).map(c => (
            <li key={c.id} className={`ohealth__item ohealth__item--${c.status}`}>
              <span className="ohealth__dot" aria-hidden="true">{ICON[c.status]}</span>
              <div>
                <strong>{c.name}</strong> <span className="owner__muted">{LABEL[c.status]}{c.ms !== undefined ? ` · ${c.ms < 1000 ? `${c.ms} ms` : `${(c.ms / 1000).toFixed(1)} s`}` : ''}</span>
                <p className="ohealth__detail">{c.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {report ? (
        <div className="owner__grid">
          <section className="owner__card">
            <h2 className="owner__h2">Settings on the server</h2>
            <p className="owner__fine">Names only — values are never shown. Change them in Amplify → Environment variables, then redeploy.</p>
            <ul className="owner__list">
              {report.settings.map(s => (
                <li key={s.name}>
                  <span><code>{s.name}</code> <span className="owner__muted">{s.note}</span></span>
                  <span>{s.set ? '✓ set' : s.needed ? '🔴 missing' : '— not set'}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="owner__card">
            <h2 className="owner__h2">This version</h2>
            <dl className="owner__stats">
              <div><dt>Deploy</dt><dd>{report.build.job ? `#${report.build.job}` : 'local'}</dd></div>
              <div><dt>Commit</dt><dd>{report.build.commit ?? '—'}</dd></div>
              <div><dt>Branch</dt><dd>{report.build.branch ?? '—'}</dd></div>
              <div><dt>Built</dt><dd>{when(report.build.builtAt)}</dd></div>
            </dl>
          </section>
        </div>
      ) : null}
    </>
  );
}

/** One-line strip for the overview (uses the last report, ≤10 min old). */
export function HealthStrip() {
  const { report } = useHealth(false);
  if (!report) return null;
  const bad = report.checks.filter(c => c.status === 'fail');
  return (
    <Link href="/owner/health" className={`ohealth__strip${bad.length ? ' ohealth__strip--bad' : ''}`}>
      {report.checks.map(c => <span key={c.id} title={`${c.name}: ${c.detail}`}>{ICON[c.status]}</span>)}
      <strong>{bad.length ? `${bad.map(c => c.name).join(', ')} down` : 'All services answering'}</strong>
    </Link>
  );
}
