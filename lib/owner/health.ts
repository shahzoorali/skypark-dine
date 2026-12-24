import { reelsState } from '@/lib/reels';
import { activeKeys } from '@/lib/payments/razorpay';
import { loadOrderingMode, orderingMode } from '@/lib/orderingMode';
import { ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import { GetSMSSandboxAccountStatusCommand, SNSClient } from '@aws-sdk/client-sns';
import { readDoc, updateDoc } from '@/lib/docStore';
import { bedrock, billedModel } from '@/lib/bedrock';
import { aiSettings, effortFields } from '@/lib/aiSettings';
import { getMenu } from '@/lib/petpooja';
import { googleConfigured } from '@/lib/googleAuth';
import { bootstrapOwners } from '@/lib/owner/admins';

/**
 * Live checks of every outside service, for /owner/health. Each runs with a
 * timeout, all in parallel. Results never include secret values.
 */

export type Status = 'ok' | 'warn' | 'fail' | 'off';
export interface Check { id: string; name: string; status: Status; ms?: number; detail: string }
export interface HealthReport { at: string; checks: Check[]; build: BuildInfo; settings: Setting[] }
export interface BuildInfo { job?: string; commit?: string; branch?: string; builtAt?: string }
export interface Setting { name: string; set: boolean; needed: boolean; note: string }

const TIMEOUT_MS = 12_000;

async function timed(id: string, name: string, run: () => Promise<{ status: Status; detail: string }>): Promise<Check> {
  const start = Date.now();
  try {
    const result = await Promise.race([
      run(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`no answer in ${TIMEOUT_MS / 1000} s`)), TIMEOUT_MS)),
    ]);
    return { id, name, ms: Date.now() - start, ...result };
  } catch (error) {
    return { id, name, ms: Date.now() - start, status: 'fail', detail: clean(error) };
  }
}

/** Error text without anything that looks like a key or token. */
function clean(error: unknown): string {
  const e = error as { name?: string; message?: string };
  const text = `${e.name && e.name !== 'Error' ? `${e.name}: ` : ''}${e.message ?? String(error)}`;
  return text.replace(/[A-Za-z0-9_\-]{24,}/g, '…').slice(0, 200);
}

const ago = (iso?: string) => {
  if (!iso) return 'never';
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  return min < 1 ? 'just now' : min < 60 ? `${min} min ago` : min < 2880 ? `${Math.round(min / 60)} h ago` : `${Math.round(min / 1440)} days ago`;
};

/* ── "Last heard from" for services that call us ─────────────────────────── */

type Seen = Record<string, { at: string; detail?: string }>;
const SEEN = 'health-seen';

/** Called by webhooks/callbacks; never throws. */
export async function markSeen(name: string, detail?: string) {
  try {
    await updateDoc<Seen, void>(SEEN, () => ({}), doc => { doc[name] = { at: new Date().toISOString(), ...(detail ? { detail } : {}) }; });
  } catch { /* health bookkeeping must never break a callback */ }
}

/* ── The checks ─────────────────────────────────────────────────────────── */

async function database() {
  if (!process.env.DOCS_TABLE) return { status: 'warn' as Status, detail: 'Local files (DOCS_TABLE not set) — fine for development only' };
  const stamp = new Date().toISOString();
  await updateDoc<{ at?: string }, void>('health-ping', () => ({}), d => { d.at = stamp; });
  const back = await readDoc<{ at?: string }>('health-ping', () => ({}));
  if (back.at !== stamp) return { status: 'fail' as Status, detail: 'Wrote a test record but read back something else' };
  return { status: 'ok' as Status, detail: `DynamoDB ${process.env.DOCS_TABLE} — write and read OK` };
}

async function model(modelId: string, effort: boolean) {
  const out = await bedrock().send(new ConverseCommand({
    modelId: billedModel(modelId),
    messages: [{ role: 'user', content: [{ text: 'Reply with the single word: ready' }] }],
    inferenceConfig: { maxTokens: 300 },
    ...(effort ? { additionalModelRequestFields: effortFields(modelId, 'low') } : {}),
  }));
  const tokens = out.usage ? ` · ${out.usage.inputTokens} in / ${out.usage.outputTokens} out tokens` : '';
  return { status: 'ok' as Status, detail: `${modelId} answered${tokens}` };
}

async function menu() {
  if ((process.env.MENU_SOURCE ?? 'mock') !== 'petpooja') return { status: 'warn' as Status, detail: 'Showing the sample menu (MENU_SOURCE is not "petpooja")' };
  // Reads the saved copy: the menu is fetched from PetPooja only from /owner/menu.
  const m = await getMenu();
  const items = m.categories.reduce((n, c) => n + c.items.length, 0);
  if (!items) return { status: 'fail' as Status, detail: 'The saved menu is empty: fetch it on the Menu page' };
  const days = Math.floor((Date.now() - Date.parse(m.fetchedAt)) / 86_400_000);
  return { status: (days >= 7 ? 'warn' : 'ok') as Status, detail: `${items} dishes in ${m.categories.length} sections · fetched from PetPooja ${days ? `${days} day${days > 1 ? 's' : ''} ago` : 'today'}` };
}

async function ordering(seen: Seen) {
  await loadOrderingMode();
  const mode = orderingMode();
  const last = seen['petpooja-callback'];
  const heard = `last message from the till ${ago(last?.at)}${last?.detail ? ` (${last.detail})` : ''}`;
  if (mode !== 'live') return { status: 'off' as Status, detail: `Ordering mode: ${mode} — orders are not sent to the kitchen · ${heard}` };
  const base = process.env.PETPOOJA_ORDER_BASE_URL;
  if (!base) return { status: 'fail' as Status, detail: 'Live mode but PETPOOJA_ORDER_BASE_URL is not set' };
  const res = await fetch(new URL(base).origin, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(8000) });
  return { status: 'ok' as Status, detail: `Order server reachable (HTTP ${res.status}) · ${heard}` };
}

async function razorpay(seen: Seen) {
  await loadOrderingMode();
  const keys = activeKeys();
  const which = `${keys.kind === 'live' ? 'live' : 'test'} keys (ordering ${orderingMode()})`;
  if (keys.problem) return { status: 'fail' as Status, detail: `${keys.problem} — online payment is off` };
  const { id, secret } = keys;
  if (!id || !secret) return { status: 'off' as Status, detail: `Razorpay ${which} not set — online payment is off${keys.kind === 'test' ? ' (simulated payments in mock mode)' : ''}` };
  const kind = keys.kind;
  const res = await fetch('https://api.razorpay.com/v1/payments?count=1', {
    headers: { authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  const hook = `webhook ${keys.webhookSecret ? `${keys.webhookSecret.length < 32 ? 'secret set but short (use 32+ characters)' : 'set'}, last ${ago(seen['razorpay-webhook']?.at)}` : 'secret not set'}`;
  if (res.status === 401) return { status: 'fail' as Status, detail: `Razorpay rejected the ${kind} keys` };
  if (!res.ok) return { status: 'warn' as Status, detail: `Razorpay answered HTTP ${res.status} · ${hook}` };
  const weak = !keys.webhookSecret || keys.webhookSecret.length < 32;
  return { status: weak ? 'warn' as Status : 'ok' as Status, detail: `Using ${which} — accepted · ${hook}` };
}

async function google() {
  if (!googleConfigured()) return { status: 'fail' as Status, detail: 'GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET not set — sign-in is off' };
  const res = await fetch('https://accounts.google.com/.well-known/openid-configuration', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (!res.ok) return { status: 'warn' as Status, detail: `Configured, but Google answered HTTP ${res.status}` };
  const admins = bootstrapOwners().length;
  return admins
    ? { status: 'ok' as Status, detail: `Configured and reachable · ${admins} owner email${admins > 1 ? 's' : ''} in ADMIN_EMAILS` }
    : { status: 'warn' as Status, detail: 'Guest sign-in works, but ADMIN_EMAILS is empty — no one can sign in to admin with Google' };
}

async function whatsapp() {
  const url = process.env.WA_CHECK_URL;
  if (!url || !process.env.WA_CHECK_TOKEN) return { status: 'off' as Status, detail: 'WA_CHECK_URL / WA_CHECK_TOKEN not set — every phone gets an SMS code' };
  const res = await fetch(`${url.replace(/\/$/, '')}/health`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
  const body = (await res.json().catch(() => ({}))) as { connected?: boolean };
  if (!res.ok) return { status: 'fail' as Status, detail: `Service answered HTTP ${res.status}` };
  return body.connected
    ? { status: 'ok' as Status, detail: 'Running and linked to the spare WhatsApp number' }
    : { status: 'fail' as Status, detail: 'Running but NOT linked to WhatsApp — relink the spare phone (see WhatsApp Service Ops)' };
}

async function sms() {
  const live = process.env.SMS_MODE === 'live';
  const region = process.env.SMS_REGION || 'us-east-1';
  const dlt = process.env.SMS_SENDER_ID && process.env.SMS_DLT_ENTITY_ID && process.env.SMS_DLT_TEMPLATE_ID;
  const sandbox = await new SNSClient({ region }).send(new GetSMSSandboxAccountStatusCommand({}));
  const parts = [
    live ? 'Live: codes are texted' : 'Test mode: codes show on screen',
    sandbox.IsInSandbox ? 'account in SMS sandbox' : 'out of sandbox',
    dlt ? 'India DLT set' : 'India DLT not registered',
  ];
  return { status: (live && !sandbox.IsInSandbox && dlt ? 'ok' : live ? 'fail' : 'warn') as Status, detail: `${region} · ${parts.join(' · ')}` };
}

/** Read about once an hour, when someone opens the home page. */
async function reels() {
  const { okAt, checkedAt, problem } = await reelsState();
  if (!checkedAt) return { status: 'off' as Status, detail: 'Not checked yet. It runs when someone opens the home page' };
  const last = okAt ? `last read ${ago(new Date(okAt).toISOString())}` : 'never read';
  return problem
    ? { status: 'warn' as Status, detail: `${problem} · ${last} · guests still see the reels we have` }
    : { status: 'ok' as Status, detail: `New reels appear by themselves · ${last}` };
}

/* ── Settings present (names only) ──────────────────────────────────────── */

const SETTINGS: { name: string; needed: boolean; note: string }[] = [
  { name: 'PUBLIC_BASE_URL', needed: true, note: 'Public address for Google redirects' },
  { name: 'DOCS_TABLE', needed: true, note: 'DynamoDB table' },
  { name: 'MENU_SOURCE', needed: true, note: 'petpooja for the real menu' },
  { name: 'PETPOOJA_APP_KEY', needed: true, note: 'PetPooja menu API' },
  { name: 'PETPOOJA_CALLBACK_SECRET', needed: false, note: 'Needed for live ordering' },
  { name: 'ORDERING_MODE', needed: false, note: 'off / mock / live — default only; owners switch it on the Ordering mode page' },
  { name: 'GOOGLE_CLIENT_ID', needed: true, note: 'Google sign-in' },
  { name: 'GOOGLE_CLIENT_SECRET', needed: true, note: 'Google sign-in' },
  { name: 'ADMIN_EMAILS', needed: true, note: 'Owners who can always sign in to admin' },
  { name: 'OWNER_SESSION_SECRET', needed: false, note: 'Own key for admin sessions (else derived)' },
  { name: 'OWNER_PASSWORD', needed: false, note: 'Emergency admin password — remove once Google works' },
  { name: 'RAZORPAY_KEY_ID', needed: false, note: 'Online payment, live keys (used only when ordering is live)' },
  { name: 'RAZORPAY_WEBHOOK_SECRET', needed: false, note: 'Live webhook: payment backup if the phone dies' },
  { name: 'RAZORPAY_TEST_KEY_ID', needed: false, note: 'Online payment, test keys (ordering off or mock)' },
  { name: 'RAZORPAY_TEST_WEBHOOK_SECRET', needed: false, note: 'Test webhook' },
  { name: 'WA_CHECK_URL', needed: false, note: 'WhatsApp number check' },
  { name: 'SMS_MODE', needed: false, note: 'live to text codes' },
  { name: 'LOYALTY_STAFF_PIN', needed: false, note: 'Staff redeem rewards' },
];

export function buildInfo(): BuildInfo {
  return { job: process.env.BUILD_JOB_ID, commit: process.env.BUILD_COMMIT?.slice(0, 7), branch: process.env.BUILD_BRANCH, builtAt: process.env.BUILD_AT };
}

export async function runHealth(): Promise<HealthReport> {
  const seen = await readDoc<Seen>(SEEN, () => ({})).catch(() => ({} as Seen));
  const checks = await Promise.all([
    timed('db', 'Database', database),
    timed('bot', 'AI waiter model', async () => { const ai = await aiSettings(); const r = await model(ai.botModel, true); return ai.waiterOff ? { status: 'warn' as Status, detail: `${r.detail} — but the waiter is switched OFF in AI settings` } : r; }),
    timed('memory', 'AI memory model', async () => model((await aiSettings()).memoryModel, false)),
    timed('menu', 'PetPooja menu', menu),
    timed('orders', 'PetPooja ordering', () => ordering(seen)),
    timed('razorpay', 'Razorpay payments', () => razorpay(seen)),
    timed('google', 'Google sign-in', google),
    timed('whatsapp', 'WhatsApp check service', whatsapp),
    timed('sms', 'SMS codes (AWS)', sms),
    timed('reels', 'Instagram reels', reels),
  ]);
  const report: HealthReport = {
    at: new Date().toISOString(),
    checks,
    build: buildInfo(),
    settings: SETTINGS.map(s => ({ ...s, set: Boolean(process.env[s.name]) })),
  };
  await updateDoc<{ report?: HealthReport }, void>('health-last', () => ({}), d => { d.report = report; }).catch(() => {});
  return report;
}

/** The last saved report (for the overview strip); runs fresh checks if older than `maxAgeMs`. */
export async function latestHealth(maxAgeMs = 10 * 60 * 1000): Promise<HealthReport> {
  const last = (await readDoc<{ report?: HealthReport }>('health-last', () => ({})).catch(() => ({} as { report?: HealthReport }))).report;
  if (last && Date.now() - Date.parse(last.at) < maxAgeMs) return last;
  return runHealth();
}
