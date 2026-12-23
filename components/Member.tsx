'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useGuest } from '@/components/Guest';

/** Screens for loyalty members' profiles (lib/member.ts). */

export interface MemberVisit { id: string; at: string; table: string; test?: boolean; items: { slug: string; name: string; quantity: number }[]; mine?: string[]; company?: string }
export interface MemberView {
  state: 'none' | 'ask' | 'on' | 'off';
  offers?: boolean;
  diet?: string;
  allergies?: string[];
  needs?: string[];
  allNeeds?: string[];
  habits?: { visits: number; weekday?: string; time?: string; company?: string; usual: string[] };
  visits?: MemberVisit[];
}

export async function memberPost<T = MemberView>(body: object): Promise<T> {
  const r = await fetch('/api/member', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('Could not save. Please try again.');
  return r.json();
}

/** Asked once, on the loyalty card and after paying. */
export function KnowMe() {
  const guest = useGuest();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (guest.member !== 'ask') return null;
  const answer = async (yes: boolean) => {
    setBusy(true);
    setError('');
    try { await memberPost({ action: 'know', yes }); await guest.reload(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  return (
    <section className="knowme" aria-labelledby="knowme-q">
      <h2 id="knowme-q">Shall we get to know you?</h2>
      <p>We’ll remember your visits, your usual and what you like. See or delete it any time.</p>
      <div className="knowme__row">
        <button type="button" className="btn-primary" disabled={busy} onClick={() => answer(true)}>Yes, know me</button>
        <button type="button" className="btn-outline" disabled={busy} onClick={() => answer(false)}>No thanks</button>
      </div>
      {error ? <p role="alert">{error}</p> : null}
      <Link href="/memory">What we keep</Link>
    </section>
  );
}

export const COMPANY_CHOICES: [string, string][] = [['alone', 'On my own'], ['partner', 'Partner'], ['family', 'Family'], ['friends', 'Friends'], ['work', 'Work']];

/** After paying: which dishes were theirs, and who they came with. Each tap is saved. */
export function AfterMeal({ table, openedAt }: { table: string; openedAt: string }) {
  const { member } = useGuest();
  const [visit, setVisit] = useState<MemberVisit>();
  const [failed, setFailed] = useState(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    if (member !== 'on') return;
    let gone = false;
    memberPost<{ visit?: MemberVisit }>({ action: 'after', table, openedAt }).then(r => { if (!gone) setVisit(r.visit); }).catch(() => {});
    return () => { gone = true; };
  }, [member, table, openedAt]);
  if (member !== 'on' || !visit) return null;

  const save = (change: Partial<MemberVisit>) => {
    const before = visit;
    setVisit({ ...visit, ...change });
    setFailed(false);
    // One at a time, so quick taps are saved in the order they were made.
    queue.current = queue.current.then(() => memberPost({ action: 'visit', id: visit.id, ...change })).catch(() => { setVisit(before); setFailed(true); });
  };
  const mine = visit.mine ?? [];
  return (
    <section className="knowme" aria-label="About your visit">
      {visit.items.length ? (
        <>
          <h2>Which were yours?</h2>
          <div className="knowme__chips">
            {visit.items.map(i => {
              const on = mine.includes(i.slug);
              return <button key={i.slug} type="button" className="knowme__chip" aria-pressed={on} onClick={() => save({ mine: on ? mine.filter(s => s !== i.slug) : [...mine, i.slug] })}>{i.name}</button>;
            })}
          </div>
        </>
      ) : null}
      <h2>Who did you come with?</h2>
      <div className="knowme__chips">
        {COMPANY_CHOICES.map(([key, label]) => <button key={key} type="button" className="knowme__chip" aria-pressed={visit.company === key} onClick={() => save({ company: key })}>{label}</button>)}
      </div>
      {failed ? <p role="alert">That didn’t save. Please tap it again.</p> : null}
    </section>
  );
}
