import { NextResponse } from 'next/server';
import { adminWith } from '@/lib/owner/auth';
import { logAdmin } from '@/lib/owner/log';
import { getMenu } from '@/lib/petpooja';
import { diffCount, diffSnaps, readReviewed, saveReviewed, snapOf } from '@/lib/menuSnapshot';

export const dynamic = 'force-dynamic';

let lastFetch = 0;

/**
 * {action: 'fetch'}   manager+ — fetch from PetPooja now (this server's cache; others refresh within a minute)
 * {action: 'review'}  manager+ — mark the current menu as reviewed (new baseline for "changes since")
 */
export async function POST(request: Request) {
  const admin = await adminWith('manager');
  if (!admin) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { action?: string };

  if (body.action === 'fetch' || body.action === 'review') {
    if (body.action === 'fetch') {
      if (Date.now() - lastFetch < 10_000) return NextResponse.json({ error: 'Just fetched — wait a few seconds.' }, { status: 429 });
      lastFetch = Date.now();
    }
    let menu;
    try {
      // Only the Fetch button asks PetPooja; reviewing marks the saved menu.
      menu = await getMenu({ force: body.action === 'fetch' });
    } catch (error) {
      return NextResponse.json({ error: `PetPooja didn’t answer: ${(error as Error).message}`.slice(0, 300) }, { status: 502 });
    }
    const dishes = menu.categories.reduce((n, c) => n + c.items.length, 0);
    if (body.action === 'fetch') {
      const before = await readReviewed();
      const changes = before ? diffCount(diffSnaps(before, snapOf(menu))) : undefined;
      await logAdmin(admin.email, 'fetched menu from PetPooja', `${dishes} dishes${changes !== undefined ? `, ${changes} changes since review` : ''}`);
      return NextResponse.json({ ok: true, dishes, changes });
    }
    await saveReviewed(menu, admin.email);
    await logAdmin(admin.email, 'marked menu reviewed', `${dishes} dishes in ${menu.categories.length} sections`);
    return NextResponse.json({ ok: true, dishes });
  }
  return NextResponse.json({ error: 'Bad request.' }, { status: 400 });
}
