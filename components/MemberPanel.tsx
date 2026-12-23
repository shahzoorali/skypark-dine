'use client';

import { useState } from 'react';
import { COMPANY_CHOICES, memberPost, type MemberView } from '@/components/Member';

const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' });

function Switch({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return <button type="button" role="switch" aria-checked={on} className={`mem__toggle${on ? ' mem__toggle--on' : ''}`} onClick={onClick}><span className="mem__knob" />{label}</button>;
}

/** A member's own page: everything we keep about them, each part removable. */
export function MemberPanel({ view, onChange }: { view: MemberView; onChange: (v: MemberView) => void }) {
  const [sure, setSure] = useState(false);
  const [error, setError] = useState('');
  const send = async (body: object) => {
    setError('');
    try { onChange(await memberPost(body)); } catch (e) { setError((e as Error).message); }
  };
  const on = view.state === 'on';
  const h = view.habits;
  const habits = !h ? [] : [
    h.visits ? `${h.visits} visit${h.visits > 1 ? 's' : ''} so far` : '',
    h.weekday || h.time ? `You usually come ${[h.weekday && `on ${h.weekday}s`, h.time && `in the ${h.time}`].filter(Boolean).join(', ')}` : '',
    h.usual.length ? `Your usual: ${h.usual.slice(0, 3).join(', ')}` : '',
    h.company ? `Usually with: ${h.company.toLowerCase()}` : '',
  ].filter(Boolean);
  return (
    <>
      <p className="mem__big">{on ? 'We remember your visits and what you like, so next time is easier.' : 'We only use your profile and loyalty card.'}</p>
      <Switch on={on} label={on ? 'Skypark knows me' : 'Get to know me'} onClick={() => (on ? setSure(true) : send({ action: 'know', yes: true }))} />
      {sure ? (
        <div className="mem__sure" role="alertdialog" aria-labelledby="mem-sure">
          <p id="mem-sure">This deletes your visits, food needs and everything the waiter remembers. Your loyalty card stays.</p>
          <div className="knowme__row">
            <button type="button" className="btn-outline" onClick={() => setSure(false)}>Keep it</button>
            <button type="button" className="btn-primary" onClick={() => { setSure(false); send({ action: 'know', yes: false }); }}>Delete it</button>
          </div>
        </div>
      ) : null}
      {error ? <p role="alert">{error}</p> : null}

      {on ? (
        <>
          <h2 className="mem__h">Food needs</h2>
          <p className="mem__note">Pick what you want us to remember. Only for suggestions, never for offers. We can’t give medical advice.</p>
          <div className="knowme__chips">
            {view.allNeeds?.map(n => { const has = view.needs?.includes(n) ?? false; return <button key={n} type="button" className="knowme__chip" aria-pressed={has} onClick={() => send({ action: 'need', need: n, yes: !has })}>{n}</button>; })}
          </div>
          <p className="mem__note">From your profile: {view.diet ?? 'no diet set'}{view.allergies?.length ? `, allergic to ${view.allergies.join(', ').toLowerCase()}` : ', no allergies set'}.</p>

          <h2 className="mem__h">Your visits</h2>
          {habits.length ? <ul className="mem__list">{habits.map(t => <li key={t} className="mem__fact"><span className="mem__text">{t}</span></li>)}</ul> : null}
          {view.visits?.length ? (
            <ul className="mem__list">
              {view.visits.map(v => {
                const own = v.items.filter(i => v.mine?.includes(i.slug)).map(i => i.name);
                return (
                  <li key={v.id} className="mem__fact">
                    <span className="mem__text">{day(v.at)}, table {v.table}{v.test ? ' (test)' : ''}
                      <small>{[own.length ? `You had ${own.join(', ')}` : '', v.company ? COMPANY_CHOICES.find(c => c[0] === v.company)?.[1] : ''].filter(Boolean).join(' · ')}</small>
                    </span>
                    <button type="button" className="mem__x" aria-label={`Forget the visit on ${day(v.at)}`} onClick={() => send({ action: 'forgetVisit', id: v.id })}>×</button>
                  </li>
                );
              })}
            </ul>
          ) : <p className="mem__empty">None yet. Scan your table’s QR code on your next visit.</p>}
        </>
      ) : null}

      <h2 className="mem__h">Offers</h2>
      <Switch on={view.offers === true} label={view.offers ? 'Offers by WhatsApp or SMS: on' : 'Offers by WhatsApp or SMS: off'} onClick={() => send({ action: 'offers', yes: !view.offers })} />
      <p className="mem__note">Two a month at most.</p>
    </>
  );
}
