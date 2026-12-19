'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const ROLE_HELP = { owner: 'Everything, including admins', manager: 'Overview, chats, reviews', staff: 'Live tables only' } as const;
type Role = keyof typeof ROLE_HELP;

async function send(body: unknown) {
  const r = await fetch('/api/owner/admins', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? 'Something went wrong.');
}

export function AddAdmin() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('staff');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form className="oadmin__add" onSubmit={async e => {
      e.preventDefault();
      setBusy(true); setError('');
      try { await send({ action: 'set', email, role }); setEmail(''); router.refresh(); } catch (err) { setError((err as Error).message); }
      setBusy(false);
    }}>
      <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="their Google email" aria-label="Email" />
      <select value={role} onChange={e => setRole(e.target.value as Role)} aria-label="Role">
        {(Object.keys(ROLE_HELP) as Role[]).map(r => <option key={r} value={r}>{r} — {ROLE_HELP[r]}</option>)}
      </select>
      <button className="owner__btn owner__btn--ok" disabled={busy}>Add</button>
      {error ? <p className="order__error">{error}</p> : null}
    </form>
  );
}

export function AdminRow({ email, role, locked }: { email: string; role: Role; locked: boolean }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const act = async (body: unknown) => {
    setError('');
    try { await send(body); router.refresh(); } catch (err) { setError((err as Error).message); }
  };
  if (locked) return <span className="owner__muted">{role}</span>;
  return (
    <span className="ochat__row">
      <select value={role} onChange={e => act({ action: 'set', email, role: e.target.value })} aria-label={`Role for ${email}`}>
        {(Object.keys(ROLE_HELP) as Role[]).map(r => <option key={r} value={r}>{r}</option>)}
      </select>
      <button type="button" className="owner__btn" onClick={() => { if (confirm(`Remove ${email}?`)) act({ action: 'remove', email }); }}>Remove</button>
      {error ? <span className="order__error">{error}</span> : null}
    </span>
  );
}
