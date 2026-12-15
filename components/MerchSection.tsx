import { MerchRail } from '@/components/Merch';
import { getMerch } from '@/lib/merch';

/** Server wrapper so the merch rail streams in without holding up the menu. */
export async function MerchSection() {
  const { items } = await getMerch();
  if (!items.length) return null;
  return <MerchRail items={items} />;
}
