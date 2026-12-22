'use client';

import { useState } from 'react';
import { post, useAction, useDesk } from './client';

const ROLES = {
  staff: { label: 'Staff', can: 'Live tables only: see orders, clear tables.' },
  manager: { label: 'Manager', can: 'Everything except settings, team, QR codes and logs. Can see guests’ details.' },
  owner: { label: 'Owner', can: 'Everything, including payments mode, settings and this list.' },
} as const;
type Role = keyof typeof ROLES;
const URL = '/api/owner/admins';
const options = (Object.keys(ROLES) as Role[]).map(r => <option key={r} value={r}>{ROLES[r].label}</option>);

export function AddPerson({ taken }: { taken: string[] }) {
  const { busy, run } = useAction();
  const { say } = useDesk();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('staff');
  return (
    <form className="a-form" onSubmit={async e => {
      e.preventDefault();
      if (taken.includes(email.trim().toLowerCase())) { say('They are already on the team. Change their role in the list.', true); return; }
      if (await run(() => post(URL, { action: 'set', email, role }), `${email} can now sign in.`)) setEmail('');
    }}>
      <div className="a-fields">
        <label className="a-field">Google email<input className="a-in" type="email" required value={email} autoComplete="off" onChange={e => setEmail(e.target.value)} /></label>
        <label className="a-field">Role<select className="a-in" value={role} onChange={e => setRole(e.target.value as Role)}>{options}</select><span>{ROLES[role].can}</span></label>
      </div>
      <div><button className="a-btn a-btn--main" disabled={busy}>Add to team</button></div>
    </form>
  );
}

export function PersonRole({ email, name, role, locked }: { email: string; name: string; role: Role; locked?: string }) {
  const { ask } = useDesk();
  const { busy, run } = useAction();
  if (locked) return <span className="a-item__end">{ROLES[role].label}<span className="a-item__sub">{locked}</span></span>;
  return (
    <span className="a-row a-item__end">
      <select className="a-in" style={{ width: 'auto' }} value={role} disabled={busy} aria-label={`Role for ${name}`} onChange={async e => {
        const next = e.target.value as Role;
        if (await ask({ title: `Make ${name} ${next === 'owner' ? 'an owner' : next === 'staff' ? 'staff' : 'a manager'}?`, text: ROLES[next].can, yes: 'Change role' })) await run(() => post(URL, { action: 'set', email, role: next }), `${name} is now ${ROLES[next].label.toLowerCase()}.`);
      }}>{options}</select>
      <button className="a-btn a-btn--quiet" disabled={busy} onClick={async () => {
        if (await ask({ title: `Remove ${name}?`, text: 'They are signed out within 30 seconds and can’t sign in again.', yes: 'Remove', danger: true })) await run(() => post(URL, { action: 'remove', email }), `${name} was removed.`);
      }}>Remove</button>
    </span>
  );
}
