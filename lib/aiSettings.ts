import { readDoc, updateDoc } from '@/lib/docStore';
import { BOT_MODEL, MEMORY_MODEL } from '@/lib/bedrock';

/**
 * Admin-chosen AI settings (doc `bot-settings`), read on each request and
 * cached ~30 s per server. Unset values fall back to BOT_MODEL / BOT_EFFORT /
 * MEMORY_MODEL. Only models on this allow-list can be picked. Each one needs a
 * tagged profile in lib/bedrock.ts and a place in the app role's IAM policy.
 *
 * `effort`: how the model takes the thinking level (they reject each other's
 * fields). `cachePoint`: Claude caches the menu only when told where to.
 * Notes give the cost per question with the menu already cached / not cached.
 */
export const MODELS = [
  { id: 'in.moonshotai.kimi-k3', label: 'Kimi K3', note: 'Default. About 0.6¢ a question, 6¢ after a quiet spell. AWS is retiring it in Singapore on 30 Jan 2027; no date for Mumbai yet.', temperature: false, effort: 'reasoning_effort' },
  { id: 'in.moonshotai.kimi-k3.1', label: 'Kimi K3.1', note: 'Newer version of K3. About 0.7¢ a question, 8¢ after a quiet spell.', temperature: false, effort: 'reasoning_effort' },
  { id: 'moonshotai.kimi-k2.5', label: 'Kimi K2.5', note: 'Older and quick. About 1¢ a question.', temperature: true, effort: 'reasoning_effort' },
  { id: 'in.anthropic.claude-haiku-5-5', label: 'Claude Haiku 5.5', note: 'Quick and very cheap. Under 0.1¢ a question, 0.4¢ after a quiet spell.', temperature: false, effort: 'output_config', cachePoint: true },
  { id: 'in.anthropic.claude-sonnet-5-6', label: 'Claude Sonnet 5.6', note: 'Newest Claude here. About 0.5¢ a question, 7¢ after a quiet spell.', temperature: false, effort: 'output_config', cachePoint: true },
  { id: 'in.anthropic.claude-sonnet-5', label: 'Claude Sonnet 5', note: 'About 0.7¢ a question, 7¢ after a quiet spell.', temperature: false, effort: 'output_config', cachePoint: true },
  { id: 'in.anthropic.claude-opus-5', label: 'Claude Opus 5', note: 'The most expensive. About 2¢ a question, 18¢ after a quiet spell.', temperature: false, effort: 'output_config', cachePoint: true },
  { id: 'in.openai.gpt-5.6-luna', label: 'GPT-5.6 Luna', note: 'Fast and very cheap; short answers. Up to 0.4¢ a question.', temperature: false, effort: 'reasoning' },
  { id: 'in.openai.gpt-5.6-terra', label: 'GPT-5.6 Terra', note: 'Fast; short answers. Up to 4¢ a question.', temperature: false, effort: 'reasoning' },
  { id: 'openai.gpt-oss-120b-1:0', label: 'gpt-oss 120B', note: 'Fast and cheap; plain answers. About 0.25¢ a question.', temperature: true, effort: 'reasoning_effort' },
  { id: 'deepseek.v3.2', label: 'DeepSeek V3.2', note: 'About 1¢ a question.', temperature: true, effort: 'reasoning_effort' },
  { id: 'zai.glm-4.7', label: 'GLM 4.7', note: 'Quick; short answers. About 1¢ a question.', temperature: true, effort: 'reasoning_effort' },
  { id: 'minimax.minimax-m2.5', label: 'MiniMax M2.5', note: 'Slowest here, 2–4 seconds to start. About 0.5¢ a question.', temperature: true, effort: 'reasoning_effort' },
] as const satisfies readonly { id: string; label: string; note: string; temperature: boolean; effort: 'reasoning_effort' | 'output_config' | 'reasoning'; cachePoint?: true }[];
export type ModelId = (typeof MODELS)[number]['id'];
export const EFFORTS = ['low', 'medium', 'high'] as const;
export type Effort = (typeof EFFORTS)[number];

/** Questions guests may ask per 10 minutes, on each server. */
export const LIMITS = {
  perTable: { min: 5, max: 200, standard: 20 },
  /** Per internet connection: everyone on the cafe Wi-Fi together. */
  perAddress: { min: 20, max: 2000, standard: 200 },
} as const;
export const limitOk = (kind: keyof typeof LIMITS, n: unknown): n is number =>
  Number.isInteger(n) && (n as number) >= LIMITS[kind].min && (n as number) <= LIMITS[kind].max;

export interface AiSettings {
  botModel?: ModelId;
  botEffort?: Effort;
  memoryModel?: ModelId;
  /** Switches the AI waiter off for guests (shows a "not available" note). */
  waiterOff?: boolean;
  perTable?: number;
  perAddress?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export const knownModel = (id: unknown): id is ModelId => MODELS.some(m => m.id === id);
/** K3 models reject `temperature`. */
export const takesTemperature = (id: string) => MODELS.find(m => m.id === id)?.temperature ?? false;
/** The thinking level, in the field this model understands. */
export function effortFields(id: string, effort: Effort): Record<string, string | { effort: string }> {
  const how = MODELS.find(m => m.id === id)?.effort ?? 'reasoning_effort';
  return how === 'reasoning_effort' ? { reasoning_effort: effort } : { [how]: { effort } };
}
/** Room for thinking plus a short reply: a big question on high can think for several thousand tokens. */
export const REPLY_TOKENS = 8000;
/** Give up when no word has come by now, before the hosting cuts the request off. */
export const FIRST_WORD_MS = 25_000;
/** The chat shows plain text; some models bold things anyway. */
export const plainText = (text: string) => text.replace(/\*+/g, '');
/** Goes right after the menu in the system prompt; empty for models that cache by themselves or not at all. */
export const menuCachePoint = (id: string): { cachePoint: { type: 'default' } }[] =>
  MODELS.some(m => m.id === id && 'cachePoint' in m) ? [{ cachePoint: { type: 'default' } }] : [];
export const modelLabel = (id: string) => MODELS.find(m => m.id === id)?.label ?? id;

const envEffort = (): Effort => (EFFORTS as readonly string[]).includes(process.env.BOT_EFFORT ?? '') ? (process.env.BOT_EFFORT as Effort) : 'low';

let cache: { at: number; value: AiSettings } | undefined;

async function stored(fresh: boolean): Promise<AiSettings> {
  if (!fresh && cache && Date.now() - cache.at < 30_000) return cache.value;
  const value = await readDoc<AiSettings>('bot-settings', () => ({})).catch(() => cache?.value ?? {});
  cache = { at: Date.now(), value };
  return value;
}

/** What the waiter and memory pass actually use now. Admin reads it fresh, so a change shows at once. */
export async function aiSettings(fresh = false) {
  const s = await stored(fresh);
  return {
    botModel: knownModel(s.botModel) ? s.botModel : BOT_MODEL,
    botEffort: s.botEffort && EFFORTS.includes(s.botEffort) ? s.botEffort : envEffort(),
    memoryModel: knownModel(s.memoryModel) ? s.memoryModel : MEMORY_MODEL,
    waiterOff: s.waiterOff === true,
    perTable: limitOk('perTable', s.perTable) ? s.perTable : LIMITS.perTable.standard,
    perAddress: limitOk('perAddress', s.perAddress) ? s.perAddress : LIMITS.perAddress.standard,
    updatedAt: s.updatedAt,
    updatedBy: s.updatedBy,
    defaults: { botModel: BOT_MODEL, botEffort: envEffort(), memoryModel: MEMORY_MODEL },
  };
}

export type AiChange = Partial<Pick<AiSettings, 'botModel' | 'botEffort' | 'memoryModel' | 'waiterOff' | 'perTable' | 'perAddress'>>;

/** Saves a change; returns what changed as "field: old → new" lines. */
export async function saveAiSettings(change: AiChange, by: string): Promise<string[]> {
  const before = await aiSettings(true);
  const lines: string[] = [];
  await updateDoc<AiSettings, void>('bot-settings', () => ({}), s => {
    if (change.botModel && change.botModel !== before.botModel) { s.botModel = change.botModel; lines.push(`waiter model: ${modelLabel(before.botModel)} → ${modelLabel(change.botModel)}`); }
    if (change.botEffort && change.botEffort !== before.botEffort) { s.botEffort = change.botEffort; lines.push(`thinking: ${before.botEffort} → ${change.botEffort}`); }
    if (change.memoryModel && change.memoryModel !== before.memoryModel) { s.memoryModel = change.memoryModel; lines.push(`memory model: ${modelLabel(before.memoryModel)} → ${modelLabel(change.memoryModel)}`); }
    if (typeof change.waiterOff === 'boolean' && change.waiterOff !== before.waiterOff) { s.waiterOff = change.waiterOff; lines.push(change.waiterOff ? 'AI waiter switched OFF' : 'AI waiter switched ON'); }
    if (change.perTable !== undefined && change.perTable !== before.perTable) { s.perTable = change.perTable; lines.push(`questions per table: ${before.perTable} → ${change.perTable}`); }
    if (change.perAddress !== undefined && change.perAddress !== before.perAddress) { s.perAddress = change.perAddress; lines.push(`questions per connection: ${before.perAddress} → ${change.perAddress}`); }
    if (lines.length) { s.updatedAt = new Date().toISOString(); s.updatedBy = by; }
  });
  cache = undefined;
  return lines;
}
