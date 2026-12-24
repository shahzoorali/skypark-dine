'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Wordmark } from '@/components/Wordmark';
import { DeskProvider, post, useDesk } from './client';
import { Icon, type IconName } from './icons';

type Role = 'owner' | 'manager' | 'staff';
interface Item { href: string; label: string; icon: IconName; min: Role; words?: string }
const RANK: Record<Role, number> = { staff: 1, manager: 2, owner: 3 };
const GROUPS: { name?: string; items: Item[] }[] = [
  { items: [
    { href: '/owner', label: 'Today', icon: 'today', min: 'manager', words: 'overview dashboard sales' },
    { href: '/owner/live', label: 'Live tables', icon: 'live', min: 'staff', words: 'open clear kitchen' },
    { href: '/owner/orders', label: 'Orders', icon: 'orders', min: 'manager', words: 'history bills payments' },
  ] },
  { name: 'Guests', items: [
    { href: '/owner/guests', label: 'Guests', icon: 'guests', min: 'manager', words: 'loyalty phone customers' },
    { href: '/owner/members', label: 'Members', icon: 'members', min: 'manager', words: 'loyalty bring back regulars slipping birthday message' },
    { href: '/owner/reviews', label: 'Reviews', icon: 'reviews', min: 'manager', words: 'stars publish hide' },
    { href: '/owner/shoutouts', label: 'Shoutouts', icon: 'shoutouts', min: 'staff', words: 'wall messages hide' },
    { href: '/owner/chats', label: 'AI chats', icon: 'chats', min: 'manager', words: 'waiter questions ratings' },
  ] },
  { name: 'Set up', items: [
    { href: '/owner/menu', label: 'Menu', icon: 'menu', min: 'manager', words: 'petpooja fetch dishes prices sold out photos' },
    { href: '/owner/ai', label: 'AI waiter', icon: 'ai', min: 'manager', words: 'instructions model limits settings' },
    { href: '/owner/mode', label: 'Ordering', icon: 'ordering', min: 'manager', words: 'mode live test location lock staff code' },
    { href: '/owner/tables', label: 'Table QR codes', icon: 'qr', min: 'owner', words: 'print links' },
    { href: '/owner/printer', label: 'Slip printer', icon: 'printer', min: 'manager', words: 'paid online receipt counter pos print' },
    { href: '/owner/admins', label: 'Team', icon: 'team', min: 'owner', words: 'admins roles access' },
  ] },
  { name: 'System', items: [
    { href: '/owner/health', label: 'Health', icon: 'health', min: 'manager', words: 'status services version' },
    { href: '/owner/log', label: 'Activity', icon: 'log', min: 'owner', words: 'admin log who changed' },
    { href: '/owner/logs', label: 'Server logs', icon: 'server', min: 'owner', words: 'debug errors' },
  ] },
];
const TABS: [string, string][] = [['/owner', 'Today'], ['/owner/live', 'Live'], ['/owner/orders', 'Orders'], ['/owner/guests', 'Guests']];

export function AdminShell({ role, who, children }: { role: Role; who: string; children: ReactNode }) {
  return <DeskProvider><Shell role={role} who={who}>{children}</Shell></DeskProvider>;
}

function Shell({ role, who, children }: { role: Role; who: string; children: ReactNode }) {
  const path = usePathname();
  const { say } = useDesk();
  const more = useRef<HTMLDialogElement>(null);
  const jump = useRef<HTMLDialogElement>(null);
  const groups = GROUPS.map(g => ({ ...g, items: g.items.filter(i => RANK[role] >= RANK[i.min]) })).filter(g => g.items.length);
  const all = groups.flatMap(g => g.items);
  const on = (href: string) => (href === '/owner' ? path === href : path === href || path.startsWith(`${href}/`));
  const staff = role === 'staff';

  useEffect(() => { more.current?.close(); jump.current?.close(); }, [path]);
  useEffect(() => {
    if (staff) return;
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key?.toLowerCase() === 'k') { e.preventDefault(); if (!document.querySelector('dialog[open]')) jump.current?.showModal(); }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [staff]);

  // A full page load, so nothing from this account stays in memory.
  const signOut = async () => { try { await post('/api/owner/logout'); location.replace('/owner/login'); } catch (e) { say((e as Error).message, true); } };

  const links = groups.map((g, n) => (
    <div key={n} role="group" aria-label={g.name ?? 'Service'}>
      {g.name ? <p className="a-group">{g.name}</p> : null}
      {g.items.map(i => <Link key={i.href} href={i.href} className={`a-nav${on(i.href) ? ' is-on' : ''}`} aria-current={on(i.href) ? 'page' : undefined}><Icon name={i.icon} />{i.label}</Link>)}
    </div>
  ));
  const me = <div className="a-me"><b title={who}>{who}</b><span>{role[0].toUpperCase() + role.slice(1)}</span><button className="a-link" onClick={signOut}>Sign out</button></div>;
  const home = staff ? '/owner/live' : '/owner';

  return (
    <>
      <aside className="a-side">
        <Link href={home} className="a-brand" aria-label="Skypark admin"><Wordmark height={24} /></Link>
        {staff ? null : <button className="a-find" onClick={() => jump.current?.showModal()}><Icon name="search" size={16} />Search<kbd>Ctrl K</kbd></button>}
        <nav aria-label="Admin">{links}</nav>
        {me}
      </aside>
      <header className="a-top">
        <Link href={home} aria-label="Skypark admin"><Wordmark height={22} /></Link>
        {staff ? <button className="a-btn a-btn--quiet" onClick={signOut}>Sign out</button> : <button className="a-btn a-btn--quiet" aria-label="Search" onClick={() => jump.current?.showModal()}><Icon name="search" size={20} /></button>}
      </header>
      <main className="a-main">{children}</main>
      {staff ? null : (
        <nav className="a-tabs" aria-label="Main">
          {TABS.map(([href, label]) => <Link key={href} href={href} className={`a-tab${on(href) ? ' is-on' : ''}`} aria-current={on(href) ? 'page' : undefined}><Icon name={all.find(i => i.href === href)!.icon} size={21} />{label}</Link>)}
          <button className={`a-tab${TABS.some(([h]) => on(h)) ? '' : ' is-on'}`} onClick={() => more.current?.showModal()}><Icon name="more" size={21} />More</button>
        </nav>
      )}
      <dialog ref={more} className="a-dialog a-more" aria-label="All pages" onClick={e => { if (e.target === e.currentTarget || (e.target as Element).closest('a')) more.current?.close(); }}>{links}{me}</dialog>
      <dialog ref={jump} className="a-dialog a-jump" aria-label="Search" onClick={e => { if (e.target === e.currentTarget) jump.current?.close(); }}>
        <Jump items={all} close={() => jump.current?.close()} />
      </dialog>
    </>
  );
}

/** Go to any page, or look the words up in orders, guests or chats. */
function Jump({ items, close }: { items: Item[]; close: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const text = q.trim(), low = text.toLowerCase();
  const find = (base: string, label: string, icon: IconName) => ({ href: `${base}?q=${encodeURIComponent(text)}${base.endsWith('orders') ? '&r=all' : ''}`, label: `${label} “${text}”`, icon });
  const hits: { href: string; label: string; icon: IconName }[] = [
    ...items.filter(i => !low || `${i.label} ${i.words ?? ''}`.toLowerCase().includes(low)),
    ...(text ? [find('/owner/orders', /^t?\d{1,4}$/i.test(text) ? 'Orders at table' : 'Find order', 'orders'), find('/owner/guests', 'Find guest', 'guests'), find('/owner/chats', 'Find in chats', 'chats')] : []),
  ];
  const go = (href?: string) => { if (!href) return; close(); setQ(''); setAt(0); router.push(href); };
  return (
    <>
      <input autoFocus value={q} placeholder="Page, table number, guest or order ID" aria-label="Search admin" role="combobox" aria-expanded="true" aria-controls="a-hits" aria-activedescendant={`a-hit-${at}`}
        onChange={e => { setQ(e.target.value); setAt(0); }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAt(n => Math.min(hits.length - 1, n + 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setAt(n => Math.max(0, n - 1)); }
          if (e.key === 'Enter') { e.preventDefault(); go(hits[at]?.href); }
        }} />
      <ul id="a-hits" role="listbox">
        {hits.map((h, i) => <li key={h.href} role="presentation"><button id={`a-hit-${i}`} role="option" aria-selected={i === at} tabIndex={-1} className={i === at ? 'is-on' : undefined} onMouseMove={() => setAt(i)} onClick={() => go(h.href)}><Icon name={h.icon} />{h.label}</button></li>)}
      </ul>
    </>
  );
}
