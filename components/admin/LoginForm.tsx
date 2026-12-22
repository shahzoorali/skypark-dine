'use client';

import { useState } from 'react';
import { post } from './client';

export function LoginForm() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form className="a-form" onSubmit={async e => {
      e.preventDefault(); setBusy(true); setError('');
      try { await post('/api/owner/login', { password }); location.replace('/owner'); } catch (x) { setError((x as Error).message); setBusy(false); }
    }}>
      <label className="a-field">Password<input className="a-in" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required /></label>
      {error ? <div className="a-notice a-bad" role="alert">{error}</div> : null}
      <button className="a-btn a-btn--main" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  );
}
