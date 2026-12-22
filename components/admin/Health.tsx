'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { HealthReport, Status } from '@/lib/owner/health';
import { when, type Tone } from '@/lib/owner/format';
import { Card, Notice, Page, Pill } from './ui';

const TONE: Record<Status, Tone> = { ok: 'ok', warn: 'warn', fail: 'bad', off: 'plain' };
const LABEL: Record<Status, string> = { ok: 'Working', warn: 'Check', fail: 'Down', off: 'Off' };
const ORDER: Status[] = ['fail', 'warn', 'ok', 'off'];

async function read(fresh: boolean): Promise<HealthReport> {
  const r = await fetch(`/api/owner/health${fresh ? '?fresh=1' : ''}`, { cache: 'no-store' });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'The check didn’t finish. Try again.');
  return r.json();
}

function verdict(report: HealthReport): { tone: Tone; text: string } {
  const down = report.checks.filter(c => c.status === 'fail'), check = report.checks.filter(c => c.status === 'warn');
  if (down.length) return { tone: 'bad', text: down.length === 1 ? `${down[0].name} is down` : `${down.length} services down` };
  if (check.length) return { tone: 'warn', text: check.length === 1 ? `Check ${check[0].name}` : `${check.length} services to check` };
  return { tone: 'ok', text: 'All services working' };
}

export function HealthPanel({ children }: { children: ReactNode }) {
  const [report, setReport] = useState<HealthReport>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const load = useCallback(() => read(true).then(r => { setReport(r); setError(''); }, e => setError((e as Error).message)).finally(() => setBusy(false)), []);
  useEffect(() => { void load(); }, [load]);
  const v = report && verdict(report);
  return (
    <Page title={<>Health {v ? <Pill tone={v.tone}>{v.text}</Pill> : null}</>} sub={report ? `Checked ${when(report.at)}` : error ? undefined : 'Checking every service. This takes a few seconds.'}
      actions={<button className="a-btn" disabled={busy} onClick={() => { setBusy(true); void load(); }}>{busy ? 'Checking…' : 'Check again'}</button>}>
      {error ? <Notice tone="bad">{error}</Notice> : null}
      {report ? (
        <ul className="a-list--flush">
          {[...report.checks].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status)).map(c => (
            <li key={c.id} className="a-item"><span><b>{c.name}</b><span className="a-item__sub">{c.detail}</span></span><span className="a-item__end"><Pill tone={TONE[c.status]}>{LABEL[c.status]}</Pill></span></li>
          ))}
        </ul>
      ) : busy ? <div className="a-skel" style={{ height: 420 }} /> : null}
      <div className="a-cols">
        {report ? (
          <Card title="Server settings">
            <ul className="a-pairs">{report.settings.map(s => <li key={s.name}><span><code>{s.name}</code><span className="a-item__sub">{s.note}</span></span><span>{s.set ? <span className="a-dim">Set</span> : s.needed ? <Pill tone="bad">Missing</Pill> : <span className="a-dim">Not set</span>}</span></li>)}</ul>
            <p className="a-note">Names only, never values. Change them in Amplify, then redeploy.</p>
          </Card>
        ) : null}
        <div className="a-stack">
          {report ? (
            <Card title="This version">
              <dl className="a-dl"><dt>Deploy</dt><dd>{report.build.job ? `#${report.build.job}` : 'Local'}</dd><dt>Commit</dt><dd className="a-mono">{report.build.commit ?? '—'}</dd><dt>Branch</dt><dd>{report.build.branch ?? '—'}</dd><dt>Built</dt><dd>{when(report.build.builtAt)}</dd></dl>
            </Card>
          ) : null}
          {children}
        </div>
      </div>
    </Page>
  );
}

/** One line for Today, from the last report (at most 10 minutes old). */
export function HealthLine() {
  const [state, setState] = useState<{ tone: Tone; text: string }>();
  useEffect(() => {
    let on = true;
    read(false).then(r => { if (on) setState(verdict(r)); }, () => { if (on) setState({ tone: 'warn', text: 'Services not checked' }); });
    return () => { on = false; };
  }, []);
  return state ? <Link href="/owner/health" prefetch={false} style={{ textDecoration: 'none' }}><Pill tone={state.tone}>{state.text}</Pill></Link> : null;
}
