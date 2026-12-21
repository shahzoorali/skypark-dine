import type { Metadata } from 'next';
import { requireOwner } from '@/lib/owner/auth';
import { OwnerNav } from '@/components/OwnerNav';
import { fetchDineInMenu } from '@/lib/petpooja/client';
import { tableKey, tableKeysRequired } from '@/lib/tableKey';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Table QR links — SKYPARK CAFE', robots: { index: false, follow: false } };

const SITE = () => (process.env.PUBLIC_BASE_URL || 'https://app.skyparkcafe.in').replace(/\/+$/, '');

/** The link to put in each table's QR code: the table name from PetPooja plus its private code. */
export default async function OwnerTablesPage() {
  const admin = await requireOwner('owner');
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
    <main className="app owner">
      <OwnerNav admin={admin} active="/owner/tables" />
      <header className="owner__head">
        <div>
          <h1 className="owner__title">Table QR links</h1>
          <p className="owner__sub">
            Put each link in that table’s QR code. The code at the end (<code>k=</code>) stops typed or guessed links from ordering or seeing the table.{' '}
            {!secret ? 'TABLE_KEY_SECRET is not set, so links have no code yet.' : tableKeysRequired() ? 'Codes are required: links without one cannot order.' : 'Codes are not required yet: switch on TABLE_KEY_REQUIRED=1 once the new QR codes are on every table.'}
          </p>
        </div>
      </header>
      {problem ? <p className="owner__sub" style={{ color: "#f88" }}>Could not read the tables from PetPooja: {problem}</p> : null}
      {[...byArea].map(([area, names]) => (
        <section key={area} className="owner__card">
          <h2 className="owner__title" style={{ fontSize: 18 }}>{area}</h2>
          <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8 }}>
            <thead><tr><th>Table</th><th>QR link</th></tr></thead>
            <tbody>
              {names.map(name => (
                <tr key={name}><td>{name}</td><td><code style={{ userSelect: 'all', wordBreak: 'break-all' }}>{link(name)}</code></td></tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </main>
  );
}
