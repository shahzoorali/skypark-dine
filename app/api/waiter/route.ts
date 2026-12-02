import Anthropic from '@anthropic-ai/sdk';
import { getMenu } from '@/lib/petpooja';
import { findDish } from '@/lib/dish';
import { WAITER_INSTRUCTIONS, menuForPrompt } from '@/lib/waiter';
import { cookies } from 'next/headers';
import { slugify } from '@/lib/photos';
import { CONSENT_COOKIE, GUEST_COOKIE, describeForWaiter, guestStore, record, touch } from '@/lib/guests';

export const dynamic = 'force-dynamic';

const MAX_TURNS = 20;
const MAX_CHARS = 500;

// Per-IP throttle (per instance). Each reply costs money; this stops a stuck
// client or a casual flood, not a determined attacker.
const hits = new Map<string, number[]>();
const LIMIT = 20;
const WINDOW_MS = 10 * 60 * 1000;

function throttled(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter(t => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

let client: Anthropic | undefined;

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: 'The AI waiter is not set up yet.' }, { status: 503 });
  }

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  if (throttled(ip)) {
    return Response.json({ error: 'Let’s take a short break — try again in a few minutes.' }, { status: 429 });
  }

  let body: { messages?: unknown; dishSlug?: unknown; table?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  }

  // Only accept plain-text user/assistant turns, alternating, starting with
  // the guest — never trust a client-built history beyond that.
  const raw = Array.isArray(body.messages) ? body.messages.slice(-MAX_TURNS) : [];
  const messages: Anthropic.Beta.BetaMessageParam[] = [];
  for (const entry of raw) {
    const role = (entry as { role?: unknown })?.role;
    const text = (entry as { text?: unknown })?.text;
    if ((role !== 'user' && role !== 'assistant') || typeof text !== 'string' || !text.trim()) continue;
    if (messages.length === 0 && role !== 'user') continue;
    if (messages.at(-1)?.role === role) continue;
    messages.push({ role, content: text.trim().slice(0, MAX_CHARS) });
  }
  if (messages.at(-1)?.role !== 'user') {
    return Response.json({ error: 'Say something to the waiter first.' }, { status: 400 });
  }

  const table = typeof body.table === 'string' ? body.table.slice(0, 10) : undefined;
  const menu = await getMenu({ tableNo: table });
  const dish =
    typeof body.dishSlug === 'string' ? await findDish(body.dishSlug, table) : undefined;

  // Guest profile (only with consent). Dishes they ask about count as interest.
  const jar = await cookies();
  let guestNote: string | null = null;
  if (jar.get(CONSENT_COOKIE)?.value === 'yes') {
    const guestId = jar.get(GUEST_COOKIE)?.value;
    const profile = guestId ? await guestStore.get(guestId) : undefined;
    if (profile) {
      const question = String(messages.at(-1)!.content).toLowerCase();
      for (const category of menu.categories) {
        for (const item of category.items) {
          if (item.name.length > 3 && question.includes(item.name.toLowerCase())) {
            record(profile, 'ask', slugify(item.name));
          }
        }
      }
      await guestStore.save(touch(profile));
      guestNote = describeForWaiter(profile, menu);
    }
  }

  // Volatile context goes after the cached prefix.
  const context = [
    guestNote,
    `Current time in Hyderabad: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', hour: 'numeric', minute: '2-digit' })}.`,
    table ? `The guest is at table ${table}.` : null,
    dish ? `The guest is looking at the page for "${dish.item.name}" (${dish.category.name}).` : null,
  ].filter(Boolean).join(' ');

  client ??= new Anthropic();
  const stream = client.beta.messages.stream({
    model: 'claude-opus-5-5',
    max_tokens: 1024,
    // A short chat reply; low effort keeps it quick and cheap.
    output_config: { effort: 'low' },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: [
      { type: 'text', text: WAITER_INSTRUCTIONS },
      { type: 'text', text: menuForPrompt(menu), cache_control: { type: 'ephemeral' } },
      { type: 'text', text: context },
    ],
    messages,
  });

  const encoder = new TextEncoder();
  const body$ = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === 'refusal') {
          controller.enqueue(encoder.encode('Sorry, I can’t help with that. Can I suggest something from the menu instead?'));
        }
      } catch (error) {
        console.error('[waiter]', error);
        controller.enqueue(encoder.encode('\n\nSorry, I lost my train of thought. Please ask me again.'));
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(body$, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
