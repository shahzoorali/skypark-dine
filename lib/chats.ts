import { deleteDoc, listDocs, readDoc, updateDoc } from '@/lib/docStore';

/**
 * Saved AI waiter conversations, so the owner can see what guests ask and
 * where the waiter goes wrong. One document per chat (`chat/<id>`), kept
 * RETENTION_DAYS. Holds only a first name for signed-in guests; never email
 * or phone.
 */

export const RETENTION_DAYS = 90;
const VALID_ID = /^[A-Za-z0-9-]{8,64}$/;

export type Rating = 1 | -1;
export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  at: string;
  /** Assistant only: ms until the first word. */
  firstWordMs?: number;
  failed?: boolean;
  rating?: Rating;
  reason?: string;
}
export interface Chat {
  id: string;
  startedAt: string;
  updatedAt: string;
  guestId?: string;
  firstName?: string;
  signedIn: boolean;
  table?: string;
  dish?: string;
  model: string;
  turns: ChatTurn[];
  /** Owner's review note. */
  note?: string;
  reviewed?: boolean;
}

/** Short, readable conversation ID for admins, e.g. C-3F9A21B7. Guests never see it. */
export const chatCode = (id: string) => `C-${id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;

export const validChatId = (id: unknown): id is string => typeof id === 'string' && VALID_ID.test(id);
const key = (id: string) => `chat/${id}`;

/** Adds the guest's message and the waiter's reply. */
export async function logExchange(
  id: string,
  meta: Omit<Chat, 'id' | 'startedAt' | 'updatedAt' | 'turns'>,
  question: string,
  reply: ChatTurn,
) {
  const now = new Date().toISOString();
  await updateDoc<Chat, void>(key(id), () => ({ id, startedAt: now, updatedAt: now, turns: [], ...meta }), chat => {
    for (const [k, v] of Object.entries(meta)) if (v !== undefined) (chat as unknown as Record<string, unknown>)[k] = v;
    chat.reviewed = false;
    chat.updatedAt = now;
    chat.turns.push({ role: 'user', text: question, at: now }, reply);
    chat.turns = chat.turns.slice(-60);
  });
}

/** Thumbs up/down on the n-th waiter reply (0-based, counting replies only). */
export async function rateReply(id: string, replyIndex: number, rating: Rating | null, reason?: string) {
  return updateDoc<Chat | null, boolean>(key(id), () => null, chat => {
    const reply = chat?.turns.filter(t => t.role === 'assistant')[replyIndex];
    if (!reply) return false;
    if (rating) reply.rating = rating; else delete reply.rating;
    if (reason) reply.reason = reason.slice(0, 200); else delete reply.reason;
    chat!.reviewed = false;
    return true;
  });
}

export const getChat = (id: string) => readDoc<Chat | null>(key(id), () => null);

export function reviewChat(id: string, note: string | undefined, reviewed: boolean) {
  return updateDoc<Chat | null, boolean>(key(id), () => null, chat => {
    if (!chat) return false;
    chat.note = note?.trim().slice(0, 1000) || undefined;
    chat.reviewed = reviewed;
    return true;
  });
}

/** All chats, newest first; deletes ones past retention. */
export async function allChats(): Promise<Chat[]> {
  const cutoff = Date.now() - RETENTION_DAYS * 86400000;
  const chats = await listDocs<Chat>('chat/');
  const keep: Chat[] = [];
  for (const c of chats) {
    if (Date.parse(c.updatedAt) < cutoff) await deleteDoc(key(c.id)).catch(() => {});
    else keep.push(c);
  }
  return keep.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function forgetGuestChats(guestId: string) {
  for (const c of await listDocs<Chat>('chat/')) if (c.guestId === guestId) await deleteDoc(key(c.id));
}

/* ── Owner's standing notes for the waiter ─────────────────────────────── */

export interface WaiterNotes { text: string; updatedAt?: string }
const NOTES = 'waiter-notes';
export const getWaiterNotes = () => readDoc<WaiterNotes>(NOTES, () => ({ text: '' }));
export const setWaiterNotes = (text: string) =>
  updateDoc<WaiterNotes, void>(NOTES, () => ({ text: '' }), n => {
    n.text = text.trim().slice(0, 3000);
    n.updatedAt = new Date().toISOString();
  });

export function chatStats(chats: Chat[]) {
  const replies = chats.flatMap(c => c.turns.filter(t => t.role === 'assistant'));
  const times = replies.map(r => r.firstWordMs).filter((n): n is number => typeof n === 'number').sort((a, b) => a - b);
  return {
    chats: chats.length,
    questions: chats.reduce((n, c) => n + c.turns.filter(t => t.role === 'user').length, 0),
    up: replies.filter(r => r.rating === 1).length,
    down: replies.filter(r => r.rating === -1).length,
    /** Chats with a thumbs-down nobody has reviewed yet. */
    downOpen: chats.filter(c => !c.reviewed && c.turns.some(t => t.rating === -1)).length,
    failed: replies.filter(r => r.failed).length,
    medianFirstWordMs: times.length ? times[Math.floor(times.length / 2)] : undefined,
    signedIn: chats.filter(c => c.signedIn).length,
  };
}
