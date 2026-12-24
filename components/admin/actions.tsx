'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Switch, post, useAction, useDesk } from './client';

export function ClearTable({ table, id, text }: { table: string; id: string; text: string }) {
  const { ask } = useDesk();
  const { busy, run } = useAction();
  return (
    <button className="a-btn" disabled={busy} onClick={async () => {
      if (await ask({ title: `Clear table ${table}?`, text, yes: 'Clear table', danger: true })) await run(() => post('/api/owner/tables', { table, id }), `Table ${table} cleared.`);
    }}>Clear table</button>
  );
}

export function ReviewButtons({ id, status }: { id: string; status: 'pending' | 'approved' | 'rejected' }) {
  const { busy, run } = useAction();
  const set = (next: 'approved' | 'rejected') => run(() => post('/api/owner/reviews', { id, status: next }), next === 'approved' ? 'Published. Guests can see it.' : 'Hidden from guests.');
  return (
    <div className="a-row" style={{ marginTop: 12 }}>
      {status !== 'approved' ? <button className="a-btn a-btn--main" disabled={busy} onClick={() => set('approved')}>Publish</button> : null}
      {status !== 'rejected' ? <button className="a-btn" disabled={busy} onClick={() => set('rejected')}>Hide</button> : null}
    </div>
  );
}

export function ShoutoutButton({ id, hidden }: { id: string; hidden: boolean }) {
  const { busy, run } = useAction();
  return (
    <div className="a-row" style={{ marginTop: 12 }}>
      <button className="a-btn" disabled={busy} onClick={() => run(() => post('/api/owner/shoutouts', { id, hide: !hidden }), hidden ? 'Guests can see it again.' : 'Hidden from guests.')}>{hidden ? 'Show again' : 'Hide'}</button>
    </div>
  );
}

/** Opens or closes the whole wall. */
export function WallSwitch({ closed }: { closed: boolean }) {
  const { busy, run } = useAction();
  return <label className="a-row">Wall {closed ? 'closed' : 'open'}<Switch on={!closed} label="Shoutouts wall open" disabled={busy} onChange={() => void run(() => post('/api/owner/shoutouts', { closed: !closed }), closed ? 'The wall is open.' : 'The wall is closed.')} /></label>;
}

/** Masked phone with a Show button; showing it is logged. */
export function PhoneReveal({ id, masked }: { id: string; masked: string }) {
  const [phone, setPhone] = useState<string>();
  const { busy, run } = useAction();
  if (phone) return <a className="a-link" href={`tel:${phone}`}>{phone}</a>;
  return <>{masked} <button className="a-link" disabled={busy} onClick={async () => { const r = await run(() => post<{ phone: string }>('/api/owner/guests', { action: 'reveal', id }), 'Shown. This was added to the activity log.'); if (r) setPhone(r.phone); }}>Show</button></>;
}

/** Opens WhatsApp with a ready message, sent by hand from the manager's own phone. Counts as one of two a month. */
export function ContactMember({ id, name, message, notNow }: { id: string; name: string; message: string; notNow?: string }) {
  const { ask } = useDesk();
  const { busy, run } = useAction();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(message);
  const [link, setLink] = useState('');
  if (link) return <a className="a-btn a-btn--main" href={link} target="_blank" rel="noopener noreferrer">Open WhatsApp</a>;
  // After the link: logging the message is what makes the next one "not now".
  if (notNow) return <span className="a-dim a-small">{notNow}</span>;
  if (!open) return <button className="a-btn" onClick={() => setOpen(true)}>Message</button>;
  return (
    <form className="a-form" onSubmit={async e => {
      e.preventDefault();
      const r = await run(() => post<{ phone: string }>('/api/owner/guests', { action: 'contact', id }), 'Ready. Open WhatsApp to send it.');
      if (r) setLink(`https://wa.me/${r.phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`);
    }}>
      <label className="a-field">Message to {name}<textarea className="a-in" rows={4} maxLength={600} value={text} onChange={e => setText(e.target.value)} /><span>Counts as one of two messages a month, and is logged.</span></label>
      <div className="a-row">
        <button className="a-btn a-btn--main" disabled={busy || !text.trim()}>Continue</button>
        <button type="button" className="a-btn" onClick={() => setOpen(false)}>Cancel</button>
        <button type="button" className="a-link" disabled={busy} onClick={async () => {
          if (await ask({ title: `Stop messages to ${name}?`, text: 'Use this when they ask you to stop. They can turn offers on again themselves.', yes: 'Stop messages' })) await run(() => post('/api/owner/guests', { action: 'stopOffers', id }), 'Done. They won’t be on the message list.');
        }}>They asked to stop</button>
      </div>
    </form>
  );
}

export function LoyaltyAdjust({ id, rewards }: { id: string; rewards: number }) {
  const { busy, run } = useAction();
  const [what, setWhat] = useState<'add' | 'remove' | 'give' | 'take'>('add');
  const [rupees, setRupees] = useState('');
  const [reason, setReason] = useState('');
  const spend = what === 'add' || what === 'remove';
  const ready = reason.trim().length >= 3 && (!spend || Number(rupees) > 0) && (what !== 'take' || rewards > 0);
  return (
    <form className="a-form" onSubmit={async e => {
      e.preventDefault();
      const body = spend ? { action: 'spend', rupees: Number(rupees) * (what === 'add' ? 1 : -1) } : { action: 'reward', change: what === 'give' ? 1 : -1 };
      if (await run(() => post('/api/owner/guests', { id, reason, ...body }), 'Loyalty card updated.')) { setRupees(''); setReason(''); }
    }}>
      <div className="a-fields">
        <label className="a-field">Change
          <select className="a-in" value={what} onChange={e => setWhat(e.target.value as typeof what)}>
            <option value="add">Add spend</option><option value="remove">Remove spend</option><option value="give">Give a reward</option><option value="take" disabled={rewards < 1}>Remove a reward</option>
          </select>
        </label>
        {spend ? <label className="a-field">Amount in ₹<input className="a-in" inputMode="numeric" maxLength={6} value={rupees} onChange={e => setRupees(e.target.value.replace(/\D/g, ''))} /></label> : null}
      </div>
      <label className="a-field">Reason<input className="a-in" value={reason} maxLength={160} onChange={e => setReason(e.target.value)} placeholder="Paid at the counter, bill 1234" /><span>Saved on the card and in the activity log.</span></label>
      <div><button className="a-btn a-btn--main" disabled={busy || !ready}>Update card</button></div>
    </form>
  );
}

export function ForgetGuest({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const { busy, run } = useAction();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [reason, setReason] = useState('');
  if (!open) return <button className="a-btn a-btn--bad" onClick={() => setOpen(true)}>Forget this guest</button>;
  return (
    <form className="a-form" onSubmit={async e => {
      e.preventDefault();
      if (await run(() => post('/api/owner/guests', { action: 'forget', id, confirm: typed, reason }), `${name} was forgotten.`)) router.replace('/owner/guests');
    }}>
      <p>This deletes {name}’s profile, loyalty card, Google link and AI chats for good.</p>
      <div className="a-fields">
        <label className="a-field">Reason (optional)<input className="a-in" value={reason} maxLength={160} onChange={e => setReason(e.target.value)} placeholder="Guest asked by email" /></label>
        <label className="a-field">Type FORGET<input className="a-in" value={typed} autoComplete="off" onChange={e => setTyped(e.target.value.trim())} /></label>
      </div>
      <div className="a-row"><button className="a-btn a-btn--bad" disabled={busy || typed !== 'FORGET'}>Delete for good</button><button type="button" className="a-btn" onClick={() => { setOpen(false); setTyped(''); }}>Cancel</button></div>
    </form>
  );
}

export function ChatReview({ id, note: initial, reviewed }: { id: string; note?: string; reviewed?: boolean }) {
  const { busy, run } = useAction();
  const [note, setNote] = useState(initial ?? '');
  const save = (done: boolean, text: string) => run(() => post('/api/owner/chats', { action: 'review', id, note, reviewed: done }), text);
  return (
    <div className="a-form">
      <label className="a-field">Your note<textarea className="a-in" value={note} rows={4} maxLength={1000} onChange={e => setNote(e.target.value)} placeholder="What went wrong, what to fix" /></label>
      <div className="a-row">
        <button className="a-btn a-btn--main" disabled={busy} onClick={() => save(true, reviewed ? 'Note saved.' : 'Marked as reviewed.')}>{reviewed ? 'Save note' : 'Mark as reviewed'}</button>
        {reviewed ? <button className="a-btn" disabled={busy} onClick={() => save(false, 'Back on the list to review.')}>Reopen</button> : null}
      </div>
    </div>
  );
}

export function MenuActions({ canReview, changes }: { canReview: boolean; changes: number }) {
  const { ask } = useDesk();
  const { busy, run } = useAction();
  const [doing, setDoing] = useState('');
  const go = async (action: 'fetch' | 'review') => {
    if (action === 'review' && changes && !(await ask({ title: `Mark ${changes} change${changes > 1 ? 's' : ''} as reviewed?`, text: 'They stop showing here. The menu guests see stays the same.', yes: 'Mark as reviewed' }))) return;
    setDoing(action);
    await run(() => post<{ dishes: number }>('/api/owner/menu', { action }), r => (action === 'fetch' ? `Guests now see ${r.dishes} dishes from PetPooja.` : 'Marked as reviewed.'));
    setDoing('');
  };
  return (
    <>
      {canReview ? <button className="a-btn" disabled={busy} onClick={() => go('review')}>Mark as reviewed</button> : null}
      <button className="a-btn a-btn--main" disabled={busy} onClick={() => go('fetch')}>{doing === 'fetch' ? 'Fetching…' : 'Fetch from PetPooja'}</button>
    </>
  );
}

export function PrintButton() {
  return <button className="a-btn a-btn--main" onClick={() => window.print()}>Print all</button>;
}
export function CopyLink({ link, label }: { link: string; label: string }) {
  const { say } = useDesk();
  return <button className="a-link a-noprint" aria-label={`Copy link for ${label}`} onClick={() => navigator.clipboard.writeText(link).then(() => say(`Link for ${label} copied.`), () => say('Could not copy. Select the link instead.', true))}>Copy link</button>;
}
