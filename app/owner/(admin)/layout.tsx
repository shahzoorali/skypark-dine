import { redirect } from 'next/navigation';
import { currentAdmin } from '@/lib/owner/auth';
import { person } from '@/lib/owner/format';
import { AdminShell } from '@/components/admin/Shell';

export const dynamic = 'force-dynamic';

/** Navigation around every admin page. Each page still checks its own role (requireOwner). */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await currentAdmin();
  if (!admin) redirect('/owner/login');
  return <AdminShell role={admin.role} who={person(admin.email)}>{children}</AdminShell>;
}
