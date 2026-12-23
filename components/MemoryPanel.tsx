'use client';

import { useEffect, useState } from 'react';
import { GoogleButton } from '@/components/Guest';
import type { MemberView } from '@/components/Member';
import { MemberPanel } from '@/components/MemberPanel';

type Fact = { id: string; text: string; kind: string; at: string };
type View = { signedIn: boolean; state: 'off' | 'ask' | 'on'; facts: Fact[] };

const ICON: Record<string, string> = { taste: '🌶️', habit: '🕒', occasion: '🎉', feedback: '💬', preference: '⭐' };

async function send(body: object): Promise<View> {
  const r = await fetch('/api/memory', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
}

/** "What Skypark remembers about me": switch learning on/off, see and delete facts. */
export function MemoryPanel() {
  const [view, setView] = useState<View>();
  const [member, setMember] = useState<MemberView>();
  const load = () => fetch('/api/memory').then(r => r.json()).then(setView).catch(() => {});
  useEffect(() => {
    load();
    fetch('/api/member').then(r => r.json()).then(setMember).catch(() => setMember({ state: 'none' }));
  }, []);

  if (!view || !member) return <p className="mem__loading">…</p>;
  if (!view.signedIn) {
    return (
      <section className="mem">
        <h1 className="mem__title">Your waiter&apos;s memory</h1>
        <p className="mem__big">Sign in so our AI waiter can remember what you like.</p>
        <GoogleButton returnTo="/memory" />
      </section>
    );
  }

  const on = view.state === 'on';
  // Loyalty members have one switch for everything, plus their visits and food needs.
  const isMember = member.state !== 'none';
  return (
    <section className="mem">
      <h1 className="mem__title">{isMember ? 'What we know about you' : '🧠 What I remember'}</h1>
      {isMember ? <><MemberPanel view={member} onChange={v => { setMember(v); load(); }} />{on ? <h2 className="mem__h">From your chats with the waiter</h2> : null}</> : <>
      <p className="mem__big">{on ? 'I learn what you like from our chats, so next time is easier.' : 'Memory is off. I only use your profile.'}</p>

      <button
        type="button"
        className={`mem__toggle${on ? ' mem__toggle--on' : ''}`}
        aria-pressed={on}
        onClick={async () => setView(await send({ action: 'consent', yes: !on }))}
      >
        <span className="mem__knob" />
        {on ? 'Remembering' : 'Turn on memory'}
      </button>
      {on ? null : <p className="mem__note">Turning it off deletes everything below.</p>}
      </>}

      {on ? (
        view.facts.length ? (
          <>
            <ul className="mem__list">
              {view.facts.map(f => (
                <li key={f.id} className="mem__fact">
                  <span className="mem__icon" aria-hidden="true">{ICON[f.kind] ?? '⭐'}</span>
                  <span className="mem__text">{f.text}</span>
                  <button type="button" className="mem__x" aria-label={`Forget: ${f.text}`}
                    onClick={async () => setView(await send({ action: 'forget', id: f.id }))}>×</button>
                </li>
              ))}
            </ul>
            <button type="button" className="mem__clear" onClick={async () => setView(await send({ action: 'forgetAll' }))}>
              Forget everything
            </button>
          </>
        ) : (
          <p className="mem__empty">Nothing yet. Chat with me about what you like!</p>
        )
      ) : null}
      <p className="mem__note">Never sold or shared for advertising. Allergies and diet come only from your profile.</p>
    </section>
  );
}
