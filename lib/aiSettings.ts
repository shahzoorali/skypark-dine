import { readDoc, updateDoc } from '@/lib/docStore';
import { BOT_MODEL, MEMORY_MODEL } from '@/lib/bedrock';

/**
 * Admin-chosen AI settings (doc `bot-settings`), read on each request and
 * cached ~30 s per server. Unset values fall back to BOT_MODEL / BOT_EFFORT /
 * MEMORY_MODEL. Only models on this allow-list can be picked; the app's IAM
 * role allows Moonshot models only.
 */
export const MODELS = [
  { id: 'in.moonshotai.kimi-k3', label: 'Kimi K3', note: 'Default. Best answers. India-only routing.', temperature: false, bot: true, memory: true },
  { id: 'in.moonshotai.kimi-k3.1', label: 'Kimi K3.1', note: 'Newer K3. India-only routing.', temperature: false, bot: true, memory: true },
  { id: 'moonshotai.kimi-k2.5', label: 'Kimi K2.5', note: 'Cheaper and quick; weaker at following the menu rules.', temperature: true, bot: true, memory: true },
] as const;
export type ModelId = (typeof MODELS)[number]['id'];
export const EFFORTS = ['low', 'medium', 'high'] as const;
export type Effort = (typeof EFFORTS)[number];

export interface AiSettings {
  botModel?: ModelId;
  botEffort?: Effort;
  memoryModel?: ModelId;
  /** Switches the AI waiter off for guests (shows a "not available" note). */
  waiterOff?: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export const knownModel = (id: unknown): id is ModelId => MODELS.some(m => m.id === id);
/** K3 models reject `temperature`. */
export const takesTemperature = (id: string) => MODELS.find(m => m.id === id)?.temperature ?? false;
export const modelLabel = (id: string) => MODELS.find(m => m.id === id)?.label ?? id;

const envEffort = (): Effort => (EFFORTS as readonly string[]).includes(process.env.BOT_EFFORT ?? '') ? (process.env.BOT_EFFORT as Effort) : 'low';

let cache: { at: number; value: AiSettings } | undefined;

async function stored(): Promise<AiSettings> {
  if (cache && Date.now() - cache.at < 30_000) return cache.value;
  const value = await readDoc<AiSettings>('bot-settings', () => ({})).catch(() => cache?.value ?? {});
  cache = { at: Date.now(), value };
  return value;
}

/** What the waiter and memory pass actually use now. */
export async function aiSettings() {
  const s = await stored();
  return {
    botModel: knownModel(s.botModel) ? s.botModel : BOT_MODEL,
    botEffort: s.botEffort && EFFORTS.includes(s.botEffort) ? s.botEffort : envEffort(),
    memoryModel: knownModel(s.memoryModel) ? s.memoryModel : MEMORY_MODEL,
    waiterOff: s.waiterOff === true,
    updatedAt: s.updatedAt,
    updatedBy: s.updatedBy,
    defaults: { botModel: BOT_MODEL, botEffort: envEffort(), memoryModel: MEMORY_MODEL },
  };
}

export type AiChange = Partial<Pick<AiSettings, 'botModel' | 'botEffort' | 'memoryModel' | 'waiterOff'>>;

/** Saves a change; returns what changed as "field: old → new" lines. */
export async function saveAiSettings(change: AiChange, by: string): Promise<string[]> {
  const before = await aiSettings();
  const lines: string[] = [];
  await updateDoc<AiSettings, void>('bot-settings', () => ({}), s => {
    if (change.botModel && change.botModel !== before.botModel) { s.botModel = change.botModel; lines.push(`waiter model: ${modelLabel(before.botModel)} → ${modelLabel(change.botModel)}`); }
    if (change.botEffort && change.botEffort !== before.botEffort) { s.botEffort = change.botEffort; lines.push(`thinking: ${before.botEffort} → ${change.botEffort}`); }
    if (change.memoryModel && change.memoryModel !== before.memoryModel) { s.memoryModel = change.memoryModel; lines.push(`memory model: ${modelLabel(before.memoryModel)} → ${modelLabel(change.memoryModel)}`); }
    if (typeof change.waiterOff === 'boolean' && change.waiterOff !== before.waiterOff) { s.waiterOff = change.waiterOff; lines.push(change.waiterOff ? 'AI waiter switched OFF' : 'AI waiter switched ON'); }
    if (lines.length) { s.updatedAt = new Date().toISOString(); s.updatedBy = by; }
  });
  cache = undefined;
  return lines;
}
