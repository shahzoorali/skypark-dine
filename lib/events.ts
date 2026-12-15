/**
 * Events — PLACEHOLDER source.
 *
 * Until Skypark has its own events feed, we borrow Hyderabad's upcoming
 * nights from ravist.in/hyd. That page has no public API, so we read the
 * `"events":[...]` array embedded in its React Server Components payload.
 * If the shape changes or the fetch fails, we fall back to static demo data.
 * Replace this module wholesale once Skypark's own events exist.
 */

export type CafeEvent = {
  id: string;
  title: string;
  date: string; // ISO date
  startTime?: string;
  venue: string;
  area?: string;
  poster?: string;
  artists: string[];
  price?: string;
  url: string;
};

const SOURCE = 'https://ravist.in/hyd';

const FALLBACK: CafeEvent[] = [
  { id: 'demo-1', title: 'Sunset Sessions on the Terrace', date: isoIn(2), startTime: '18:30', venue: 'Skypark Cafe', area: 'Banjara Hills', artists: ['Resident DJ'], url: SOURCE },
  { id: 'demo-2', title: 'Acoustic Thursdays', date: isoIn(4), startTime: '20:00', venue: 'Skypark Cafe', area: 'Banjara Hills', artists: ['Live band'], url: SOURCE },
  { id: 'demo-3', title: 'Weekend Brunch & Vinyl', date: isoIn(6), startTime: '11:00', venue: 'Skypark Cafe', area: 'Banjara Hills', artists: ['Guest selector'], url: SOURCE },
];

function isoIn(days: number) {
  return new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
}

type RavistEvent = {
  _id: string;
  title: string;
  date: string;
  startTime?: string;
  venue?: { name?: string; area?: string };
  artists?: { name?: string }[];
  posterUrl?: string;
  ticketLink?: string;
  entryPrice?: string;
  isCancelled?: boolean;
};

export async function getEvents(): Promise<{ events: CafeEvent[]; live: boolean }> {
  try {
    const res = await fetch(SOURCE, {
      headers: { 'user-agent': 'Mozilla/5.0 (skypark-dine events placeholder)' },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`ravist ${res.status}`);
    const raw = parseEvents(await res.text());
    const events = raw
      .filter(e => !e.isCancelled && e.title && e.date)
      .slice(0, 8)
      .map<CafeEvent>(e => ({
        id: e._id,
        title: e.title,
        date: e.date.slice(0, 10),
        startTime: e.startTime || undefined,
        venue: e.venue?.name ?? 'Hyderabad',
        area: e.venue?.area,
        poster: e.posterUrl || undefined,
        artists: (e.artists ?? []).map(a => a.name ?? '').filter(Boolean),
        price: e.entryPrice || undefined,
        url: e.ticketLink || SOURCE,
      }));
    return events.length ? { events, live: true } : { events: FALLBACK, live: false };
  } catch {
    return { events: FALLBACK, live: false };
  }
}

/** Rebuild the RSC stream from self.__next_f.push chunks and pull the events array. */
function parseEvents(html: string): RavistEvent[] {
  const chunks = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)];
  const stream = chunks.map(m => JSON.parse(m[1]) as string).join('');
  const start = stream.indexOf('"events":[');
  if (start < 0) return [];
  const from = start + '"events":'.length;
  // Bracket-match the array, respecting strings.
  let depth = 0;
  let inStr = false;
  for (let i = from; i < stream.length; i++) {
    const c = stream[i];
    if (inStr) {
      if (c === '\\') i++;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === '[' || c === '{') depth++;
    else if (c === ']' || c === '}') {
      depth--;
      if (depth === 0) return JSON.parse(stream.slice(from, i + 1));
    }
  }
  return [];
}
