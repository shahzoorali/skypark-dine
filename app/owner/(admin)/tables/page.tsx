import type { Metadata } from 'next';
import qrcode from 'qrcode-generator';
import { requireOwner } from '@/lib/owner/auth';
import { fetchDineInMenu } from '@/lib/petpooja/client';
import { tableKey, tableKeysRequired } from '@/lib/tableKey';
import { CopyLink, PrintButton } from '@/components/admin/actions';
import { Card, Empty, Notice, Page } from '@/components/admin/ui';
import { plural } from '@/lib/owner/format';

export const metadata: Metadata = { title: 'Table QR codes — Skypark admin', robots: { index: false, follow: false } };

const SITE = () => (process.env.PUBLIC_BASE_URL || 'https://app.skyparkcafe.in').replace(/\/+$/, '');

/** One path, so a page of codes stays small. Medium error correction, 4-module quiet border. */
function Qr({ text, label }: { text: string; label: string }) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  return <svg viewBox={`0 0 ${n + 8} ${n + 8}`} role="img" aria-label={label} shapeRendering="crispEdges"><path fill="#fff" d={`M0 0h${n + 8}v${n + 8}H0z`} /><path fill="#000" d={d} /></svg>;
}

/** The QR code for each table: the table name from PetPooja plus its private code. */
export default async function TablesPage() {
  await requireOwner('owner');
  let tables: { name: string; area: string }[] = [];
  let problem = '';
  try {
    const raw = await fetchDineInMenu(''); // blank table: PetPooja returns areas and tables
    const areas = new Map((raw.areas ?? []).map(a => [a.restaurantareaid, (a as { displayname?: string }).displayname ?? a.area_name ?? '']));
    tables = (raw.tables ?? [])
      .filter(t => t.table_no && (t as { active?: string }).active !== '0')
      .map(t => ({ name: t.table_no!, area: areas.get(t.restaurantareaid) || 'Other' }));
  } catch (error) {
    problem = (error as Error).message;
  }
  const secret = Boolean(process.env.TABLE_KEY_SECRET);
  const link = (table: string) => {
    const k = tableKey(table);
    return `${SITE()}/?table=${encodeURIComponent(table)}${k ? `&k=${k}` : ''}`;
  };
  const byArea = new Map<string, string[]>();
  for (const t of tables) byArea.set(t.area, [...(byArea.get(t.area) ?? []), t.name]);

  return (
    <Page title="Table QR codes" sub={tables.length ? `${plural(tables.length, 'table')} from PetPooja. Print them, or copy a link for your designer.` : 'One code per table, from the tables in PetPooja.'} actions={tables.length ? <PrintButton /> : undefined}>
      <div className="a-noprint">
        {!secret ? <Notice tone="warn">Links have no private code yet, so anyone can type a table number. Set TABLE_KEY_SECRET on the server before you print: printing first means printing again.</Notice>
          : tableKeysRequired() ? <Notice tone="ok">Private codes are required. A link without its code can’t order.</Notice>
          : <Notice>Each link has a private code, but old links without one still work. Once these are on every table, set TABLE_KEY_REQUIRED=1 on the server.</Notice>}
      </div>
      {problem ? <Notice tone="bad">Couldn’t read the tables from PetPooja: {problem}</Notice> : null}
      {!problem && !tables.length ? <Empty title="No tables in PetPooja" /> : null}
      {[...byArea].map(([area, names]) => (
        <Card key={area} title={area} side={plural(names.length, 'table')}>
          <ul className="a-qrs">
            {names.map(name => <li key={name} className="a-qr"><Qr text={link(name)} label={`QR code for table ${name}`} /><b>Table {name}</b><span>Pay in the app to fill your loyalty cups</span><CopyLink link={link(name)} label={`table ${name}`} /></li>)}
          </ul>
        </Card>
      ))}
    </Page>
  );
}
