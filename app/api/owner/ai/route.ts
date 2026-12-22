import { NextResponse } from 'next/server';
import { ConverseStreamCommand } from '@aws-sdk/client-bedrock-runtime';
import { adminWith } from '@/lib/owner/auth';
import { logAdmin } from '@/lib/owner/log';
import { bedrock, billedModel } from '@/lib/bedrock';
import { EFFORTS, FIRST_WORD_MS, LIMITS, REPLY_TOKENS, aiSettings, effortFields, menuCachePoint, knownModel, limitOk, modelLabel, plainText, saveAiSettings, type AiChange, type Effort } from '@/lib/aiSettings';
import { getMenu } from '@/lib/petpooja';
import { WAITER_INSTRUCTIONS, menuForPrompt } from '@/lib/waiter';
import { getWaiterNotes } from '@/lib/chats';

export const dynamic = 'force-dynamic';

const lastTest = new Map<string, number>();

/**
 * {action: 'test', model, effort, question}  manager+ — runs the real waiter prompt once (not saved as a chat)
 * {action: 'save', botModel?, botEffort?, memoryModel?, waiterOff?, perTable?, perAddress?}  owner — logged
 */
export async function POST(request: Request) {
  const admin = await adminWith('manager');
  if (!admin) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const effortOk = (e: unknown): e is Effort => (EFFORTS as readonly unknown[]).includes(e);

  if (body.action === 'test') {
    if (!knownModel(body.model) || !effortOk(body.effort)) return NextResponse.json({ error: 'Pick a model and thinking level.' }, { status: 400 });
    const question = typeof body.question === 'string' ? body.question.trim().slice(0, 300) : '';
    if (!question) return NextResponse.json({ error: 'Type a test question.' }, { status: 400 });
    if (Date.now() - (lastTest.get(admin.email) ?? 0) < 5000) return NextResponse.json({ error: 'Wait a few seconds between tests.' }, { status: 429 });
    lastTest.set(admin.email, Date.now());

    const [menu, notes] = await Promise.all([getMenu(), getWaiterNotes()]);
    const started = Date.now();
    let firstWordMs: number | undefined;
    let reply = '';
    let usage: { inputTokens?: number; outputTokens?: number; cacheReadInputTokens?: number; cacheWriteInputTokens?: number } | undefined;
    const abort = AbortSignal.timeout(FIRST_WORD_MS);
    try {
      const response = await bedrock().send(new ConverseStreamCommand({
        modelId: billedModel(body.model),
        system: [
          { text: WAITER_INSTRUCTIONS },
          ...(notes.text ? [{ text: `Notes from the cafe owner (follow them):\n${notes.text}` }] : []),
          { text: menuForPrompt(menu) },
          ...menuCachePoint(body.model),
          { text: 'This is a test by the cafe team from the admin page. Answer as you would a guest who is not signed in.' },
        ],
        messages: [{ role: 'user', content: [{ text: question }] }],
        inferenceConfig: { maxTokens: REPLY_TOKENS },
        additionalModelRequestFields: effortFields(body.model, body.effort),
      }), { abortSignal: abort });
      for await (const event of response.stream ?? []) {
        const text = plainText(event.contentBlockDelta?.delta?.text ?? '');
        if (text) { firstWordMs ??= Date.now() - started; reply += text; }
        if (event.metadata?.usage) usage = event.metadata.usage;
      }
    } catch (error) {
      const e = error as Error;
      return NextResponse.json({ error: `${modelLabel(body.model)} failed: ${e.name === 'TimeoutError' ? `no full answer in ${FIRST_WORD_MS / 1000} s` : e.message}`.slice(0, 300) }, { status: 502 });
    }
    return NextResponse.json({
      reply: reply.trim() || '(empty reply)', firstWordMs, totalMs: Date.now() - started,
      // Bedrock may serve most of the prompt from its cache; count those tokens too.
      inputTokens: usage ? (usage.inputTokens ?? 0) + (usage.cacheReadInputTokens ?? 0) + (usage.cacheWriteInputTokens ?? 0) : undefined,
      cachedTokens: usage?.cacheReadInputTokens, outputTokens: usage?.outputTokens,
    });
  }

  if (body.action === 'save') {
    if (admin.role !== 'owner') return NextResponse.json({ error: 'Only owners can change AI settings.' }, { status: 403 });
    const change: AiChange = {};
    if (body.botModel !== undefined) { if (!knownModel(body.botModel)) return NextResponse.json({ error: 'Unknown model.' }, { status: 400 }); change.botModel = body.botModel; }
    if (body.memoryModel !== undefined) { if (!knownModel(body.memoryModel)) return NextResponse.json({ error: 'Unknown model.' }, { status: 400 }); change.memoryModel = body.memoryModel; }
    if (body.botEffort !== undefined) { if (!effortOk(body.botEffort)) return NextResponse.json({ error: 'Unknown thinking level.' }, { status: 400 }); change.botEffort = body.botEffort; }
    if (body.waiterOff !== undefined) change.waiterOff = body.waiterOff === true;
    for (const kind of ['perTable', 'perAddress'] as const) {
      const n = body[kind];
      if (n === undefined) continue;
      if (!limitOk(kind, n)) return NextResponse.json({ error: `The limit ${kind === 'perTable' ? 'per table' : 'per connection'} must be a whole number from ${LIMITS[kind].min} to ${LIMITS[kind].max}.` }, { status: 400 });
      change[kind] = n;
    }
    if (change.perTable !== undefined || change.perAddress !== undefined) {
      const now = await aiSettings(true);
      if ((change.perAddress ?? now.perAddress) < (change.perTable ?? now.perTable)) {
        return NextResponse.json({ error: 'The limit per connection can’t be lower than the limit per table.' }, { status: 400 });
      }
    }
    const lines = await saveAiSettings(change, admin.email);
    if (lines.length) await logAdmin(admin.email, 'changed AI settings', lines.join('; '));
    return NextResponse.json({ ok: true, changed: lines, settings: await aiSettings() });
  }
  return NextResponse.json({ error: 'Bad request.' }, { status: 400 });
}
