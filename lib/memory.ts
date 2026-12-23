import { ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import { randomUUID } from 'node:crypto';
import { bedrock, billedModel } from '@/lib/bedrock';
import { aiSettings, takesTemperature } from '@/lib/aiSettings';
import { giftThresholdPaise } from '@/config/loyalty';
import { NEEDS, isMember, needsToOffer, safeFact, setKnow } from '@/lib/member';
import { guestStore, type GuestMemory, type GuestProfile, type MemoryKind } from '@/lib/guests';

/**
 * Level 1–2 of the bot: it knows the guest (profile, orders, taste) and keeps
 * a small memory of facts it learns in chat. Learning needs a signed-in guest
 * who said yes; they can see, delete or switch it off on /memory.
 */

const MAX_FACTS = 40;
const KINDS: MemoryKind[] = ['taste', 'habit', 'occasion', 'feedback', 'preference'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export type MemoryState = 'off' | 'ask' | 'on';

export function memoryState(profile: GuestProfile | undefined): MemoryState {
  if (!profile?.account) return 'off';
  const consent = profile.memory?.consent;
  return consent ? (consent.yes ? 'on' : 'off') : 'ask';
}

function istToday() {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'numeric' }).formatToParts(new Date());
  return { day: Number(parts.find(p => p.type === 'day')!.value), month: Number(parts.find(p => p.type === 'month')!.value) };
}

/** Days from today (IST) to a day/month, 0–365. */
function daysUntil(d: { day: number; month: number }) {
  const t = istToday();
  const year = 2001; // any non-leap year; we only need the gap
  const a = Date.UTC(year, t.month - 1, t.day), b = Date.UTC(year, d.month - 1, d.day);
  return Math.round(((b - a) / 86400000 + 365) % 365);
}

/** What the signed-in guest told us, plus what the bot remembers. Never email or phone. */
export function knownGuest(profile: GuestProfile, { firstTurn = true } = {}): string | null {
  if (!profile.account) return null;
  const d = profile.details ?? {};
  const lines: string[] = [];
  if (d.firstName) lines.push(`The guest's first name is ${d.firstName}. Use it now and then, not in every reply.`);
  if (d.diet) lines.push(`Diet they told us: ${d.diet}. Respect it strictly.`);
  if (d.allergies?.length) {
    lines.push(`Allergies they told us: ${d.allergies.join(', ')}. Flag any dish that usually contains these, and still tell them to confirm with staff.`);
  }
  for (const [label, date] of [['birthday', d.birthday], ['wedding anniversary', d.anniversary]] as const) {
    if (!date) continue;
    const gap = daysUntil(date);
    if (gap === 0) lines.push(firstTurn ? `Today is their ${label}! Wish them warmly.` : `Today is their ${label}; you already wished them, don't repeat it.`);
    else if (gap <= 7) lines.push(`Their ${label} is in ${gap} day${gap > 1 ? 's' : ''} (${date.day} ${MONTHS[date.month - 1]}). Mention it only if it fits naturally.`);
  }
  const card = profile.loyalty;
  if (card) {
    const left = Math.max(0, giftThresholdPaise - (card.spendPaise ?? 0));
    lines.push(card.rewardsAvailable
      ? `They have ${card.rewardsAvailable} loyalty reward${card.rewardsAvailable > 1 ? 's' : ''} ready to use.`
      : `Loyalty: ₹${Math.ceil(left / 100)} more spend unlocks their next gift. Mention only if they ask or are deciding on one more item.`);
  }
  if (memoryState(profile) === 'on' && profile.memory?.facts.length) {
    const facts = [...profile.memory.facts].sort((a, b) => b.confidence - a.confidence).slice(0, 25);
    lines.push(`What you remember from earlier chats (use it quietly; never list it back or say you "track" them; if they correct something, believe them):\n${facts.map(f => `- ${f.text}`).join('\n')}`);
  }
  if (!lines.length) return null;
  return `From the guest's profile and earlier visits (they did not say these in this chat; if you refer to one, say "your profile says"):\n${lines.join('\n')}`;
}

const LEARN_PROMPT = `You keep a short memory about one guest of Skypark Cafe for its AI waiter. Read the latest chat and the facts already saved, and decide what is worth remembering for their next visit.

Save only things the GUEST said or clearly showed about themselves: tastes (spice, flavours, ingredients they love or avoid), drinks, habits (who they come with, when, how hungry), occasions with a date they mentioned, and feedback about dishes or service. Never save what the waiter already knew or said from the profile (name, birthday, anniversary, loyalty) or what the waiter suggested unless the guest agreed or reacted. Never save allergies or diet (the profile holds those), health, religion, politics, money, relationships beyond an occasion, or anything about other people's personal details. No guesses.

Separately, if the GUEST says they themselves are cutting down on or avoiding something in their food, list what matches in "needs", using only these exact words: ${NEEDS.join(', ')}. The food need only; never write an illness anywhere, pregnancy or medical reason anywhere, not even in a fact, and don't repeat the need as a fact. We ask the guest before saving it.

Each fact: under 80 characters, third person, no name ("Loves smoky, spicy starters", "Comes with colleagues on weekday lunches", "Found the Alfredo pasta too salty in Dec 2026").
If the chat contradicts or updates a saved fact, put its id in "forget" and add the corrected fact. If the chat confirms a saved fact, put its id in "confirm".
Most chats teach nothing new: then return empty lists.

Reply with JSON only:
{"add":[{"text":"...","kind":"taste|habit|occasion|feedback|preference","confidence":0.5-0.9}],"confirm":["id"],"forget":["id"],"needs":[]}`;

type Learned = { add?: { text?: unknown; kind?: unknown; confidence?: unknown }[]; confirm?: unknown[]; forget?: unknown[]; needs?: unknown };

function parseJson(text: string): Learned | undefined {
  const start = text.indexOf('{'), end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return;
  try { return JSON.parse(text.slice(start, end + 1)); } catch { return; }
}

/** Merges what was learned into memory; pure, for tests. */
export function applyLearned(memory: GuestMemory, learned: Learned, now = new Date()): GuestMemory {
  const at = now.toISOString();
  const ids = (list?: unknown[]) => new Set((list ?? []).filter((x): x is string => typeof x === 'string'));
  const forget = ids(learned.forget), confirm = ids(learned.confirm);
  let facts = memory.facts.filter(f => !forget.has(f.id)).map(f =>
    confirm.has(f.id) ? { ...f, seen: f.seen + 1, at, confidence: Math.min(0.95, f.confidence + 0.1) } : f);
  for (const raw of (learned.add ?? []).slice(0, 3)) {
    const text = typeof raw.text === 'string' ? raw.text.trim().replace(/\s+/g, ' ').slice(0, 100) : '';
    if (text.length < 4 || !safeFact(text, learned.needs)) continue;
    const kind = KINDS.includes(raw.kind as MemoryKind) ? (raw.kind as MemoryKind) : 'preference';
    const confidence = typeof raw.confidence === 'number' ? Math.max(0.3, Math.min(0.9, raw.confidence)) : 0.6;
    const same = facts.find(f => f.text.toLowerCase() === text.toLowerCase());
    if (same) { same.seen++; same.at = at; continue; }
    facts.push({ id: randomUUID().slice(0, 8), text, kind, confidence, at, seen: 1 });
  }
  // Weak, old facts fade; keep the strongest and newest.
  const halfYear = now.getTime() - 182 * 86400000;
  facts = facts.filter(f => f.confidence >= 0.6 || Date.parse(f.at) > halfYear);
  facts.sort((a, b) => b.confidence - a.confidence || b.at.localeCompare(a.at));
  return { ...memory, facts: facts.slice(0, MAX_FACTS), learnedAt: at };
}

/** The silent pass after a chat reply. Safe to fail. Returns a food need to ask the member about. */
export async function learnFromChat(guestId: string, turns: { role: 'user' | 'assistant'; text: string }[]): Promise<string[]> {
  const profile = await guestStore.get(guestId);
  if (!profile || memoryState(profile) !== 'on') return [];
  const saved = profile.memory?.facts ?? [];
  const chat = turns.slice(-6).map(t => `${t.role === 'user' ? 'GUEST' : 'WAITER'}: ${t.text}`).join('\n');
  const modelId = (await aiSettings()).memoryModel;
  const result = await bedrock().send(new ConverseCommand({
    modelId: billedModel(modelId),
    system: [{ text: LEARN_PROMPT }],
    messages: [{
      role: 'user',
      content: [{ text: `Saved facts:\n${saved.map(f => `${f.id}: ${f.text}`).join('\n') || '(none)'}\n\nLatest chat:\n${chat}` }],
    }],
    inferenceConfig: { maxTokens: 1200, ...(takesTemperature(modelId) ? { temperature: 0.2 } : {}) },
  }));
  const text = result.output?.message?.content?.map(c => c.text ?? '').join('') ?? '';
  const learned = parseJson(text);
  if (!learned) return [];
  const offer = needsToOffer(profile, learned.needs);
  if (!learned.add?.length && !learned.forget?.length && !learned.confirm?.length) return offer;
  await guestStore.update(guestId, p => {
    if (memoryState(p) !== 'on') return; // switched off meanwhile
    p.memory = applyLearned(p.memory ?? { facts: [] }, learned);
  });
  return offer;
}

export function setConsent(p: GuestProfile, yes: boolean) {
  if (isMember(p)) return setKnow(p, yes); // members have one switch for memory, visits and habits
  // Saying no also wipes what was learned.
  p.memory = { consent: { yes, at: new Date().toISOString() }, facts: yes ? p.memory?.facts ?? [] : [] };
}
