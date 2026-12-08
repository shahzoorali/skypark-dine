import { promises as fs } from 'node:fs';
import path from 'node:path';
import { ConditionalCheckFailedException, DynamoDBClient, GetItemCommand, PutItemCommand } from '@aws-sdk/client-dynamodb';
import { dataFile } from '@/lib/dataDir';

/**
 * Small JSON documents (orders, guests, reviews), one per name.
 *  - DOCS_TABLE set → DynamoDB (shared by every server copy; needed on Amplify).
 *  - otherwise      → files in ./data (local dev).
 * Updates are read-modify-write with a version check, retried on conflict,
 * so two servers never overwrite each other's changes.
 */
const TABLE = process.env.DOCS_TABLE;
let client: DynamoDBClient | undefined;
const db = () => (client ??= new DynamoDBClient({ region: process.env.DOCS_REGION || process.env.AWS_REGION || 'ap-south-1' }));

interface Loaded<T> { value: T; version: number }

async function load<T>(name: string, fallback: () => T): Promise<Loaded<T>> {
  if (TABLE) {
    const out = await db().send(new GetItemCommand({ TableName: TABLE, Key: { pk: { S: name } }, ConsistentRead: true }));
    if (!out.Item) return { value: fallback(), version: 0 };
    return { value: JSON.parse(out.Item.body.S ?? 'null') ?? fallback(), version: Number(out.Item.v.N ?? 0) };
  }
  try {
    return { value: JSON.parse(await fs.readFile(dataFile(name), 'utf8')) as T, version: 0 };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { value: fallback(), version: 0 };
    throw error;
  }
}

/** Saves; returns false if someone else saved first (DynamoDB only). */
async function save<T>(name: string, value: T, version: number): Promise<boolean> {
  if (TABLE) {
    try {
      await db().send(new PutItemCommand({
        TableName: TABLE,
        Item: { pk: { S: name }, body: { S: JSON.stringify(value) }, v: { N: String(version + 1) }, updatedAt: { S: new Date().toISOString() } },
        ConditionExpression: version === 0 ? 'attribute_not_exists(pk)' : 'v = :v',
        ExpressionAttributeValues: version === 0 ? undefined : { ':v': { N: String(version) } },
      }));
      return true;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return false;
      throw error;
    }
  }
  const file = dataFile(name);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(value, null, 2));
  await fs.rename(tmp, file);
  return true;
}

export async function readDoc<T>(name: string, fallback: () => T): Promise<T> {
  return (await load(name, fallback)).value;
}

const queues = new Map<string, Promise<unknown>>();

/** Runs fn on the current document and saves it; one at a time per name. */
export function updateDoc<T, R>(name: string, fallback: () => T, fn: (doc: T) => R | Promise<R>): Promise<R> {
  const run = (queues.get(name) ?? Promise.resolve()).then(async () => {
    for (let attempt = 0; attempt < 6; attempt++) {
      const { value, version } = await load(name, fallback);
      const result = await fn(value);
      if (await save(name, value, version)) return result;
      await new Promise(r => setTimeout(r, 40 + Math.random() * 120));
    }
    throw new Error('Busy — please try again.');
  });
  queues.set(name, run.catch(() => undefined));
  return run;
}
