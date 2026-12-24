import { readDoc, updateDoc } from '@/lib/docStore';

/**
 * Skypark's own Instagram reels, newest first, kept up to date by itself.
 *
 * Source: the public embed page of the profile, which lists its latest posts,
 * including reels others posted with Skypark as collaborator. Checked about
 * once an hour, when someone opens the home page. New reels are added to the
 * `reels` doc with their cover (Instagram's own image links expire), so the
 * row keeps working, only without new reels, if Instagram can't be read.
 */
export interface Reel { id: string; title: string; at: number }
interface ReelsDoc { reels: Reel[]; checkedAt: number; okAt?: number; problem?: string }

const PROFILE = 'skyparkcafe';
const SHOW = 8;
const KEEP = 24;
const EVERY_MS = 60 * 60 * 1000;
const RETRY_MS = 15 * 60 * 1000;
const COVER_MAX = 250_000; // a saved document can hold 400 KB

/** Already on the profile when this was built; covers are in public/reels. */
const FIRST: Reel[] = [
  { id: 'Dfd1ULWTqNP', title: 'Bento cakes and bedazzling', at: 1794109906 },
  { id: 'DfaV4inTHLn', title: 'Serving looks and good food', at: 1793992763 },
  { id: 'DfXVcIRSRlO', title: 'Friday night, live and singing along', at: 1793891867 },
  { id: 'DfRK_fHROZD', title: 'Debate night at Skypark', at: 1793685063 },
  { id: 'DeBe3J3TK7G', title: 'A true Banjara Hills classic', at: 1791011126 },
  { id: 'DauvWw7Pn3b', title: 'Craving something chatpata?', at: 1783939788 },
  { id: 'DZIXXG2yaym', title: 'New people, one long table', at: 1780504656 },
];
const FIRST_IDS = new Set(FIRST.map(r => r.id));
const VALID_ID = /^[A-Za-z0-9_-]{8,20}$/;

export const coverUrl = (id: string) => (FIRST_IDS.has(id) ? `/reels/${id}.jpg` : `/api/reels/${id}`);
const empty = (): ReelsDoc => ({ reels: [], checkedAt: 0 });

let memory: { doc: ReelsDoc; at: number } | undefined;
let checking: Promise<ReelsDoc> | undefined;
const due = (doc: ReelsDoc) => Date.now() - doc.checkedAt > (doc.problem ? RETRY_MS : EVERY_MS);

export async function getReels(): Promise<Reel[]> {
  let doc = memory && Date.now() - memory.at < 5 * 60 * 1000 ? memory.doc : undefined;
  try {
    doc ??= await readDoc('reels', empty);
    if (due(doc)) doc = await (checking ??= check().finally(() => { checking = undefined; }));
    memory = { doc, at: Date.now() };
  } catch (error) {
    console.error('[reels]', error);
  }
  const saved = doc?.reels ?? [];
  return [...saved, ...FIRST.filter(f => !saved.some(r => r.id === f.id))].sort((a, b) => b.at - a.at).slice(0, SHOW);
}

/** For the Health page. */
export const reelsState = () => readDoc('reels', empty);

export async function reelCover(id: string): Promise<Buffer | undefined> {
  if (!VALID_ID.test(id)) return undefined;
  const saved = await readDoc<{ jpeg: string } | null>(`reel-cover/${id}`, () => null);
  return saved ? Buffer.from(saved.jpeg, 'base64') : undefined;
}

async function check(): Promise<ReelsDoc> {
  const known = new Set([...FIRST_IDS, ...(await readDoc('reels', empty)).reels.map(r => r.id)]);
  const found: Reel[] = [];
  let problem: string | undefined;
  try {
    const fresh = (await latest()).filter(r => !known.has(r.id));
    await Promise.all(fresh.map(async ({ cover, ...reel }) => { if (await saveCover(reel.id, cover)) found.push(reel); }));
  } catch (error) {
    problem = (error as Error).message.slice(0, 120);
    console.error('[reels] Instagram not read:', problem);
  }
  return updateDoc('reels', empty, doc => {
    doc.reels = [...found.filter(f => !doc.reels.some(r => r.id === f.id)), ...doc.reels].sort((a, b) => b.at - a.at).slice(0, KEEP);
    doc.checkedAt = Date.now();
    if (problem) doc.problem = problem;
    else { delete doc.problem; doc.okAt = doc.checkedAt; }
    return { ...doc };
  });
}

async function saveCover(id: string, url: string): Promise<boolean> {
  try {
    const host = new URL(url).hostname;
    if (!/\.(fbcdn\.net|cdninstagram\.com)$/.test(host)) return false;
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    const jpeg = Buffer.from(await res.arrayBuffer());
    if (!res.ok || jpeg.length > COVER_MAX || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return false;
    await updateDoc(`reel-cover/${id}`, () => ({ jpeg: '' }), doc => { doc.jpeg = jpeg.toString('base64'); });
    return true;
  } catch (error) {
    console.error('[reels] cover', id, (error as Error).message);
    return false; // tried again at the next check
  }
}

interface EmbedPost {
  shortcode?: string; is_video?: boolean; taken_at_timestamp?: number; display_url?: string;
  display_resources?: { src: string; config_width: number }[];
  edge_media_to_caption?: { edges?: { node?: { text?: string } }[] };
}

async function latest(): Promise<(Reel & { cover: string })[]> {
  const res = await fetch(`https://www.instagram.com/${PROFILE}/embed/`, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`Instagram answered HTTP ${res.status}`);
  const raw = /"contextJSON":"((?:[^"\\]|\\.)*)"/.exec(await res.text());
  if (!raw) throw new Error('Instagram sent a page without posts');
  const context = (JSON.parse(JSON.parse(`"${raw[1]}"`)) as { context?: { graphql_media?: { shortcode_media?: EmbedPost }[] } }).context;
  const posts = context?.graphql_media;
  if (!Array.isArray(posts) || !posts.length) throw new Error('Instagram sent a page without posts');
  return posts.flatMap(({ shortcode_media: p }) => {
    const cover = p?.display_resources?.find(r => r.config_width >= 480)?.src ?? p?.display_url;
    if (!p?.is_video || !p.shortcode || !VALID_ID.test(p.shortcode) || !cover) return [];
    return [{ id: p.shortcode, title: titleOf(p.edge_media_to_caption?.edges?.[0]?.node?.text), at: p.taken_at_timestamp ?? Math.floor(Date.now() / 1000), cover }];
  });
}

/** A short title from the caption: its first line, without hashtags. */
function titleOf(caption = ''): string {
  const line = caption.split('\n').map(l => l.replace(/#\S+/g, '').replace(/\s+/g, ' ').trim()).find(l => /[\p{L}\p{N}]/u.test(l));
  if (!line) return 'At Skypark';
  const chars = [...line];
  return chars.length <= 60 ? line : `${chars.slice(0, 58).join('').replace(/\s\S*$/, '')}…`;
}
