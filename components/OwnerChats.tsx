'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

async function post(body: unknown) {
  const r = await fetch('/api/owner/chats', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'Something went wrong.');
}

/** The owner's standing instructions, added to every waiter chat. */
export function WaiterNotesForm({ initial }: { initial: string }) {
  const [text, setText] = useState(initial);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | string>('idle');
  return (
    <form className="ochat__notes" onSubmit={async e => {
      e.preventDefault();
      setState('saving');
      try { await post({ action: 'notes', text }); setState('saved'); } catch (err) { setState((err as Error).message); }
    }}>
      <textarea value={text} onChange={e => { setText(e.target.value); setState('idle'); }} rows={5} maxLength={3000}
        placeholder={'e.g.\nDessert of the week is the Biscoff Cheesecake — suggest it first.\nWe are out of oat milk today.\nNever call the pizzas "wood-fired".'} />
      <div className="ochat__row">
        <button className="owner__btn owner__btn--ok" disabled={state === 'saving'}>Save instructions</button>
        <span className="owner__muted">{state === 'saved' ? 'Saved — the waiter uses them from the next message.' : state === 'idle' || state === 'saving' ? '' : state}</span>
      </div>
    </form>
  );
}

export function ChatReview({ id, note: initial, reviewed }: { id: string; note?: string; reviewed?: boolean }) {
  const router = useRouter();
  const [note, setNote] = useState(initial ?? '');
  const [busy, setBusy] = useState(false);
  const save = async (done: boolean) => {
    setBusy(true);
    try { await post({ action: 'review', id, note, reviewed: done }); router.refresh(); } finally { setBusy(false); }
  };
  return (
    <div className="ochat__notes">
      <textarea value={note} onChange={e => setNote(e.target.value)} rows={3} maxLength={1000} placeholder="Your note: what went wrong, what to fix…" />
      <div className="ochat__row">
        <button className="owner__btn owner__btn--ok" disabled={busy} onClick={() => save(true)}>{reviewed ? 'Save note' : 'Mark reviewed'}</button>
        {reviewed ? <button className="owner__btn" disabled={busy} onClick={() => save(false)}>Mark unreviewed</button> : null}
      </div>
    </div>
  );
}
