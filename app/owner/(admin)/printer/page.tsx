import type { Metadata } from 'next';
import { requireOwner } from '@/lib/owner/auth';
import { nowIso, person, rupees, since, when, type Tone } from '@/lib/owner/format';
import { PRINTER_APP, printerStatus, type Slip } from '@/lib/printer';
import { AutoRefresh } from '@/components/admin/client';
import { ConnectPrinter, PrinterButtons, ReprintButton } from '@/components/admin/Printer';
import { Card, Page, Pill } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'Slip printer — Skypark admin', robots: { index: false, follow: false } };

const KIND: Record<Slip['kind'], string> = { paid: 'Paid online', settle: 'Settle on POS by hand', test: 'Test slip' };
const STATE: Record<Slip['state'], { label: string; tone: Tone }> = {
  queued: { label: 'Printer not ready', tone: 'bad' }, waiting: { label: 'Waiting', tone: 'warn' }, sent: { label: 'Printing', tone: 'info' }, printed: { label: 'Printed', tone: 'ok' }, failed: { label: 'Not printed', tone: 'bad' },
};

export default async function PrinterPage() {
  const admin = await requireOwner('manager');
  const { device, online, slips } = await printerStatus();
  const owner = admin.role === 'owner';
  const old = device && device.version !== PRINTER_APP.version;
  return (
    <Page narrow title="Slip printer" sub="Prints a “PAID ONLINE” slip at the billing counter when a guest pays in the app.">
      <AutoRefresh seconds={10} at={nowIso()} />
      {device ? (
        <Card title={<>{device.pc} <Pill tone={online ? 'ok' : 'bad'}>{online ? 'Connected' : 'Not connected'}</Pill></>} side={`Connected ${when(device.pairedAt)} by ${person(device.pairedBy)}`}>
          <dl className="a-dl">
            <dt>Printer</dt><dd>{device.printer || 'Not chosen yet. Choose it on the POS computer.'}</dd>
            <dt>Last heard from</dt><dd>{online ? 'Just now' : `${since(device.seenAt)} ago`}</dd>
            <dt>Program</dt><dd>Version {device.version || 'unknown'}{old ? <>. <a className="a-link" href={PRINTER_APP.file} download>Get version {PRINTER_APP.version}</a></> : null}</dd>
          </dl>
          {online ? null : <p className="a-note">Check the POS computer is on, has internet, and shows the Skypark icon near the clock. Waiting slips print when it is back.</p>}
          <PrinterButtons owner={owner} pc={device.pc} />
        </Card>
      ) : null}
      {device ? null : owner ? <ConnectPrinter file={PRINTER_APP.file} version={PRINTER_APP.version} /> : <Card title="No printer connected"><p className="a-dim">An owner can connect one here.</p></Card>}
      {device ? (
        <Card title="Slips" side="Newest first">
          <p className="a-note" style={{ marginBottom: 14 }}>“Printed” means the printer took the slip. Orders in Test mode don’t print.</p>
          {slips.length ? (
            <ul className="a-list">
              {slips.slice(0, 30).map(s => (
                <li key={`${s.id}-${s.rev}`}><div className="a-item">
                  <span>
                    <b>{s.table ? `Table ${s.table}` : KIND[s.kind]}</b>{s.amount ? `, ${rupees(s.amount / 100, true)}` : ''}
                    <span className="a-item__sub">{when(s.createdAt)}{s.table ? `. ${KIND[s.kind]}` : ''}{s.rev > 1 ? '. Reprint' : ''}{s.note ? `. ${s.note}` : ''}</span>
                  </span>
                  <span className="a-item__end">
                    <Pill tone={STATE[s.state].tone}>{STATE[s.state].label}</Pill>
                    {s.kind !== 'test' && (s.state === 'printed' || s.state === 'failed' || s.state === 'queued') ? <ReprintButton id={s.id} again={s.state !== 'failed'} /> : null}
                  </span>
                </div></li>
              ))}
            </ul>
          ) : <p className="a-dim">None yet. Send a test slip to try it.</p>}
        </Card>
      ) : null}
    </Page>
  );
}
