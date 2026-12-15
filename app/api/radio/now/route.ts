/**
 * Now playing on Ravist Radio, from ravist's metadata API.
 * Cached here for a few seconds so many guests make one upstream call.
 */

export const dynamic = 'force-dynamic';

export type NowPlaying = { artist: string; track: string; genre: string | null; art: string | null; release: string | null };

const UPSTREAM = 'https://api.ravist.in/api/radio/metadata';
const TTL = 10_000;

let cached: { at: number; data: NowPlaying | null } | null = null;
let lastGood: { at: number; data: NowPlaying } | null = null;
let inflight: Promise<NowPlaying | null> | null = null;

const str = (v: unknown, max = 120) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

// Only show cover art served over https, so a bad value can't load something odd.
function safeArt(v: unknown): string | null {
  const s = str(v, 500);
  if (!s) return null;
  try { return new URL(s).protocol === 'https:' ? s : null; } catch { return null; }
}

async function load(): Promise<NowPlaying | null> {
  try {
    const res = await fetch(UPSTREAM, { cache: 'no-store', signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const json = await res.json();
    const d = json?.success ? json.data : null;
    const artist = str(d?.artist), track = str(d?.track);
    if (!artist || !track) return null;
    return { artist, track, genre: str(d.genre, 40), art: safeArt(d.art), release: str(d.details?.release) };
  } catch {
    return null;
  }
}

export async function GET() {
  const now = Date.now();
  if (!cached || now - cached.at > TTL) {
    inflight ??= load().finally(() => { inflight = null; });
    const data = await inflight;
    if (data) lastGood = { at: Date.now(), data };
    // Keep showing the last good song for up to a minute if ravist blips.
    cached = { at: Date.now(), data: data ?? (lastGood && Date.now() - lastGood.at < 60_000 ? lastGood.data : null) };
  }
  return Response.json({ now: cached.data }, { headers: { 'Cache-Control': 'no-store' } });
}
