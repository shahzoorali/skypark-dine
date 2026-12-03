'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

async function post(url: string, body?: unknown) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'Something went wrong.');
  return data;
}

export function LoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="owner-login"
      onSubmit={async event => {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
          await post('/api/owner/login', { password });
          router.replace('/owner');
          router.refresh();
        } catch (e) {
          setError((e as Error).message);
          setBusy(false);
        }
      }}
    >
      <label>
        Password
        <input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
      </label>
      {error ? <p className="order__error" role="alert">{error}</p> : null}
      <button type="submit" className="waiter__btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  );
}

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="owner__link"
      onClick={async () => {
        await post('/api/owner/logout');
        router.replace('/owner/login');
      }}
    >
      Sign out
    </button>
  );
}

/** Re-renders the dashboard every 30 s while it is on screen. */
export function AutoRefresh({ seconds = 30 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) router.refresh(); }, seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds]);
  return null;
}

export function ReviewActions({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const act = (status: 'approved' | 'rejected') => async () => {
    setBusy(true);
    try {
      await post('/api/owner/reviews', { id, status });
      router.refresh();
    } catch (e) {
      alert((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <div className="owner__actions">
      <button type="button" className="owner__btn owner__btn--ok" onClick={act('approved')} disabled={busy}>Publish</button>
      <button type="button" className="owner__btn" onClick={act('rejected')} disabled={busy}>Hide</button>
    </div>
  );
}

export function CloseTableButton({ table }: { table: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="owner__btn"
      disabled={busy}
      onClick={async () => {
        if (!confirm(`Clear table ${table} in the app? Do this only after it is closed on the till.`)) return;
        setBusy(true);
        try {
          await post('/api/owner/tables', { table });
          router.refresh();
        } catch (e) {
          alert((e as Error).message);
          setBusy(false);
        }
      }}
    >
      Clear table
    </button>
  );
}
