import { readDoc, updateDoc } from '@/lib/docStore';

/**
 * Who may use /owner, and with which role.
 *
 * - owner: everything, including admins and settings
 * - manager: overview, chats, reviews, guests; no admin or settings changes
 * - staff: live tables only
 *
 * Emails in ADMIN_EMAILS (comma-separated) are always owners, so nobody can
 * lock the café out. Everyone else is added on /owner/admins (doc `admins`).
 */

export type Role = 'owner' | 'manager' | 'staff';
export const ROLES: Role[] = ['owner', 'manager', 'staff'];
const RANK: Record<Role, number> = { staff: 1, manager: 2, owner: 3 };
export const atLeast = (role: Role, min: Role) => RANK[role] >= RANK[min];

export interface AdminUser { email: string; role: Role; addedAt: string; addedBy: string; name?: string; lastSignInAt?: string }
interface AdminsDoc { users: AdminUser[]; seen?: Record<string, { at: string; name?: string }> }

const DOC = 'admins';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const validEmail = (e: unknown): e is string => typeof e === 'string' && e.length <= 120 && EMAIL.test(e);

export function bootstrapOwners(): string[] {
  return (process.env.ADMIN_EMAILS ?? '').split(',').map(e => e.trim().toLowerCase()).filter(validEmail);
}

let cache: { at: number; users: AdminUser[] } | undefined;

export async function listAdmins(fresh = false): Promise<AdminUser[]> {
  if (!fresh && cache && Date.now() - cache.at < 30_000) return cache.users;
  const doc = await readDoc<AdminsDoc>(DOC, () => ({ users: [] }));
  const users = doc.users.map(u => ({ ...u }));
  for (const email of bootstrapOwners()) {
    const found = users.find(u => u.email === email);
    if (found) found.role = 'owner';
    else users.unshift({ email, role: 'owner', addedAt: '', addedBy: 'ADMIN_EMAILS' });
  }
  for (const u of users) {
    const seen = doc.seen?.[u.email];
    if (seen) { u.lastSignInAt = seen.at; u.name ??= seen.name; }
  }
  cache = { at: Date.now(), users };
  return users;
}

export async function roleOf(email: string): Promise<Role | undefined> {
  return (await listAdmins()).find(u => u.email === email.toLowerCase())?.role;
}

/** Adds or changes an admin. Bootstrap owners can't be changed here. */
export async function setAdmin(email: string, role: Role, by: string) {
  email = email.toLowerCase();
  if (bootstrapOwners().includes(email)) throw new Error('This owner is set in ADMIN_EMAILS on the server.');
  await updateDoc<AdminsDoc, void>(DOC, () => ({ users: [] }), doc => {
    const found = doc.users.find(u => u.email === email);
    if (found) found.role = role;
    else doc.users.push({ email, role, addedAt: new Date().toISOString(), addedBy: by });
  });
  cache = undefined;
}

export async function removeAdmin(email: string) {
  email = email.toLowerCase();
  if (bootstrapOwners().includes(email)) throw new Error('This owner is set in ADMIN_EMAILS on the server.');
  await updateDoc<AdminsDoc, void>(DOC, () => ({ users: [] }), doc => {
    doc.users = doc.users.filter(u => u.email !== email);
  });
  cache = undefined;
}

export async function noteSignIn(email: string, name?: string) {
  await updateDoc<AdminsDoc, void>(DOC, () => ({ users: [] }), doc => {
    doc.seen = { ...doc.seen, [email]: { at: new Date().toISOString(), ...(name ? { name } : {}) } };
  });
}
