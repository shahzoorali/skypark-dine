import { ReelsRail } from '@/components/Community';
import { coverUrl, getReels } from '@/lib/reels';

/** Server wrapper so the reels stream in without holding up the menu. */
export async function ReelsSection() {
  const reels = await getReels();
  return <ReelsRail reels={reels.map(r => ({ id: r.id, title: r.title, cover: coverUrl(r.id) }))} />;
}
