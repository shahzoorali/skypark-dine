import { reelCover } from '@/lib/reels';

/** The saved cover picture of a reel (lib/reels.ts). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const jpeg = await reelCover((await params).id);
  if (!jpeg) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(jpeg), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=604800, immutable' } });
}
