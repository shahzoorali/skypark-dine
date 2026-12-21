import Link from 'next/link';
import { Wordmark } from '@/components/Wordmark';
import { LogoutButton } from '@/components/OwnerControls';
import { atLeast } from '@/lib/owner/admins';
import type { Admin } from '@/lib/owner/auth';

const LINKS = [
  { href: '/owner', label: 'Overview', min: 'manager' },
  { href: '/owner/live', label: 'Live tables', min: 'staff' },
  { href: '/owner/orders', label: 'Orders', min: 'manager' },
  { href: '/owner/guests', label: 'Guests', min: 'manager' },
  { href: '/owner/menu', label: 'Menu', min: 'manager' },
  { href: '/owner/chats', label: 'AI chats', min: 'manager' },
  { href: '/owner/ai', label: 'AI settings', min: 'manager' },
  { href: '/owner/mode', label: 'Ordering mode', min: 'manager' },
  { href: '/owner/tables', label: 'Table QR', min: 'owner' },
  { href: '/owner/health', label: 'Health', min: 'manager' },
  { href: '/owner/admins', label: 'Admins', min: 'owner' },
  { href: '/owner/log', label: 'Log', min: 'owner' },
  { href: '/owner/logs', label: 'Server logs', min: 'owner' },
] as const;

/** Top bar for every admin page: sections this person may open, who they are, sign out. */
export function OwnerNav({ admin, active }: { admin: Admin; active: string }) {
  return (
    <nav className="onav" aria-label="Admin">
      <div className="onav__top">
        <Link href={admin.role === 'staff' ? '/owner/live' : '/owner'} className="onav__brand"><Wordmark height={22} /> <span>admin</span></Link>
        <span className="onav__who">{admin.email === 'password' ? 'Shared password' : admin.email} · {admin.role}</span>
        <LogoutButton />
      </div>
      <div className="onav__links">
        {LINKS.filter(l => atLeast(admin.role, l.min)).map(l => (
          <Link key={l.href} href={l.href} className={`onav__link${l.href === active ? ' is-active' : ''}`}>{l.label}</Link>
        ))}
      </div>
    </nav>
  );
}
