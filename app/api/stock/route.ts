import { NextResponse } from 'next/server';
import { getMenu } from '@/lib/petpooja';

export const dynamic = 'force-dynamic';

/**
 * Which items can be ordered right now. Open menu pages poll this so a dish
 * the owner turns off in PetPooja shows "Sold out" within about a minute,
 * without the guest reloading.
 *
 * Returns the ids that ARE available: an item PetPooja drops from the
 * payload entirely (rather than flagging it) then reads as sold out too.
 */
export async function GET(request: Request) {
  const tableNo = new URL(request.url).searchParams.get('table') ?? undefined;
  try {
    const menu = await getMenu({ tableNo });
    const available = menu.categories.flatMap(category =>
      category.items.filter(item => item.inStock).map(item => item.id),
    );
    return NextResponse.json(
      { available, fetchedAt: menu.fetchedAt },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[stock] fetch failed', error);
    return NextResponse.json({ error: 'unavailable' }, { status: 502 });
  }
}
