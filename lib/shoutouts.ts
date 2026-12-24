import { randomUUID } from 'node:crypto';
import { readDoc, updateDoc } from '@/lib/docStore';

/**
 * The Shoutouts wall: short public messages from guests at the cafe. They
 * show at once; staff can hide any of them, or a manager can close the wall
 * (/owner/shoutouts). Guests see the last 24 hours; all are deleted after 7 days.
 */
export interface Shoutout { id: string; at: string; name: string; text: string; table: string; guestId?: string; hidden?: { by: string; at: string } }
interface Wall { closed?: boolean; list: Shoutout[] }

const DOC = 'shoutouts';
export const MAX_TEXT = 140;
const SHOWN = 30;
const SHOW_MS = 24 * 60 * 60 * 1000;
const KEEP_MS = 7 * SHOW_MS;
const KEEP = 500;
const empty = (): Wall => ({ list: [] });

export async function publicWall() {
  const wall = await readDoc(DOC, empty);
  const expired = (m?: Shoutout) => Boolean(m) && Date.now() - Date.parse(m!.at) > KEEP_MS;
  if (expired(wall.list[0])) await updateDoc(DOC, empty, w => { w.list = w.list.filter(m => !expired(m)); }).catch(e => console.error('[shoutouts] clean-up', e));
  const since = Date.now() - SHOW_MS;
  return {
    closed: Boolean(wall.closed),
    messages: wall.closed ? [] : wall.list.filter(m => !m.hidden && Date.parse(m.at) > since).slice(-SHOWN).map(({ id, at, name, text, table }) => ({ id, at, name, text, table })),
  };
}

export const adminWall = () => readDoc(DOC, empty);

/** Adds a message, or says why not. */
export async function addShoutout(input: Pick<Shoutout, 'name' | 'text' | 'table' | 'guestId'>): Promise<string | undefined> {
  return updateDoc(DOC, empty, wall => {
    if (wall.closed) return 'Shoutouts are closed right now.';
    const now = Date.now();
    const recent = wall.list.filter(m => m.table === input.table && now - Date.parse(m.at) < 10 * 60 * 1000);
    if (recent.some(m => m.text.toLowerCase() === input.text.toLowerCase())) return 'Your table just said that.';
    if (recent.length >= 5) return 'Your table has sent a lot. Please wait a few minutes.';
    wall.list = [...wall.list, { id: randomUUID(), at: new Date(now).toISOString(), ...input }].filter(m => now - Date.parse(m.at) < KEEP_MS).slice(-KEEP);
    return undefined;
  });
}

export const setHidden = (id: string, hide: boolean, by: string) =>
  updateDoc(DOC, empty, wall => {
    const message = wall.list.find(m => m.id === id);
    if (!message) return undefined;
    if (hide) message.hidden = { by, at: new Date().toISOString() };
    else delete message.hidden;
    return message.text;
  });

export const setClosed = (closed: boolean) => updateDoc(DOC, empty, wall => { wall.closed = closed; });

/** "Forget me" takes the guest's messages down too. */
export async function forgetShoutouts(guestId: string) {
  if (!(await readDoc(DOC, empty)).list.some(m => m.guestId === guestId)) return;
  await updateDoc(DOC, empty, wall => { wall.list = wall.list.filter(m => m.guestId !== guestId); });
}

/* ── What may go on the wall ── */

// Whole words only, so ordinary words that contain one of these still pass.
const RUDE = new Set(('fuck fucker fuckers fucking fucked motherfucker shit bullshit bitch bitches bastard asshole dick cunt pussy slut whore rape rapist porn nude nudes nigger nigga faggot retard '
  + 'chutiya chutiye chutiyapa madarchod maderchod behenchod bhenchod benchod bhosdike bhosadike bsdk gandu gaandu randi rand lund lauda lavda loda harami haramkhor kamina kutti '
  + 'lanja lanjakodaka lanjakoduku dengu dengey dengutha modda pooku puku gudda erripuka').split(' '));
const LEET: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };

/** The cleaned message, or an error to show the guest. */
export function cleanShoutout(value: unknown): { text: string } | { error: string } {
  if (typeof value !== 'string') return { error: 'Type a message first.' };
  // Drops control and invisible direction characters and runs of stacked accents.
  const text = value.normalize('NFC').replace(/[\p{Cc}\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]+/gu, ' ').replace(/(\p{M}{3})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim();
  if (!text) return { error: 'Type a message first.' };
  if ([...text].length > MAX_TEXT) return { error: `Please keep it under ${MAX_TEXT} characters.` };
  if (/https?:|www\.|\S@\S+\.\S|\b[a-z0-9-]+\.(com|in|co|net|org|me|ly|gg|io|app|link|xyz|info)\b/i.test(text)) return { error: 'Please leave out links and email addresses.' };
  if (/\d(?:[\s().+-]*\d){7,}/.test(text)) return { error: 'Please leave out phone numbers.' };
  const words = text.toLowerCase().replace(/[013457@$!](?=\p{L})|(?<=\p{L})[013457@$]/gu, c => LEET[c] ?? c).split(/[^\p{L}\p{M}]+/u);
  if (words.some(w => RUDE.has(w) || RUDE.has(w.replace(/(.)\1+/gu, '$1')))) return { error: 'Please keep it friendly. Everyone at the cafe can see this.' };
  return { text };
}
