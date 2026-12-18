/**
 * One-off: split the old single "guests.json" document into one record per guest
 * (guest/<id>) plus a Google-account index (guest-sub/<sub>).
 * Safe to re-run: a guest is only (re)written when the old copy is newer.
 *   DynamoDB:  DOCS_TABLE=skypark-dine-docs DOCS_REGION=ap-south-1 node scripts/migrate-guests.mjs
 *   Local:     node scripts/migrate-guests.mjs            (./data)
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { DynamoDBClient, GetItemCommand, PutItemCommand } from '@aws-sdk/client-dynamodb';

const TABLE = process.env.DOCS_TABLE;
const db = TABLE && new DynamoDBClient({ region: process.env.DOCS_REGION || 'ap-south-1' });
const dir = process.env.DATA_DIR || path.join(process.cwd(), 'data');

async function get(name) {
  if (TABLE) {
    const out = await db.send(new GetItemCommand({ TableName: TABLE, Key: { pk: { S: name } }, ConsistentRead: true }));
    return out.Item ? { value: JSON.parse(out.Item.body.S), v: Number(out.Item.v.N) } : null;
  }
  try { return { value: JSON.parse(await fs.readFile(path.join(dir, name), 'utf8')), v: 0 }; } catch { return null; }
}
async function put(name, value, prevV) {
  if (TABLE) {
    await db.send(new PutItemCommand({
      TableName: TABLE,
      Item: { pk: { S: name }, body: { S: JSON.stringify(value) }, v: { N: String((prevV ?? 0) + 1) }, updatedAt: { S: new Date().toISOString() } },
    }));
    return;
  }
  const file = path.join(dir, name);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(value, null, 2));
}

const legacy = await get('guests.json');
const all = legacy?.value ?? {};
let wrote = 0, kept = 0, indexed = 0;
for (const p of Object.values(all)) {
  if (!p?.id || !/^[A-Za-z0-9-]{1,64}$/.test(p.id)) continue;
  const cur = await get(`guest/${p.id}`);
  if (!cur || Date.parse(p.lastSeenAt) > Date.parse(cur.value?.lastSeenAt ?? 0)) { await put(`guest/${p.id}`, p, cur?.v); wrote++; } else kept++;
  if (p.account?.sub) {
    const name = `guest-sub/${p.account.sub.replace(/[^A-Za-z0-9_-]/g, '')}`;
    const idx = await get(name);
    if (!idx?.value?.id) { await put(name, { id: p.id }, idx?.v); indexed++; }
  }
}
console.log(`${TABLE ? 'DynamoDB' : 'local'}: ${Object.keys(all).length} old profiles → wrote ${wrote}, kept ${kept}, indexed ${indexed} accounts. Old document left in place.`);
