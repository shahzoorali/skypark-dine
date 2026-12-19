'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function MenuActions({ canReview, changes }: { canReview: boolean; changes?: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const run = async (action: 'fetch' | 'review') => {
    if (action === 'review' && changes && !confirm(`Mark these ${changes} changes as reviewed? They'll stop showing here.`)) return;
    setBusy(action); setMsg('');
    try {
      const r = await fetch('/api/owner/menu', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? 'Something went wrong.');
      setMsg(action === 'fetch' ? `Fetched ${d.dishes} dishes from PetPooja.` : 'Marked as reviewed.');
      router.refresh();
    } catch (e) { setMsg((e as Error).message); }
    setBusy('');
  };
  return (
    <div className="ochat__row">
      <button className="owner__btn owner__btn--ok" disabled={!!busy} onClick={() => run('fetch')}>{busy === 'fetch' ? 'Fetching…' : 'Fetch from PetPooja now'}</button>
      {canReview ? <button className="owner__btn" disabled={!!busy} onClick={() => run('review')}>{busy === 'review' ? 'Saving…' : 'Mark all as reviewed'}</button> : null}
      {msg ? <span className="owner__muted">{msg}</span> : null}
    </div>
  );
}
