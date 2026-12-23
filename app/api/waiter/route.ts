import { ConverseStreamCommand, type Message } from '@aws-sdk/client-bedrock-runtime';
import { bedrock, billedModel } from '@/lib/bedrock';
import { FIRST_WORD_MS, REPLY_TOKENS, aiSettings, effortFields, menuCachePoint, plainText } from '@/lib/aiSettings';
import { getWaiterNotes, logExchange, validChatId, type ChatTurn } from '@/lib/chats';
import { describeMember, nextQuestion } from '@/lib/member';
import { knownGuest, memoryState, type MemoryState } from '@/lib/memory';
import { loadOrderingMode, orderingMode } from '@/lib/orderingMode';
import { getMenu } from '@/lib/petpooja';
import { findDish } from '@/lib/dish';
import { WAITER_INSTRUCTIONS, menuForPrompt } from '@/lib/waiter';
import { cookies } from 'next/headers';
import { slugify } from '@/lib/photos';
import { throttle } from '@/lib/throttle';
import { CONSENT_COOKIE, GUEST_COOKIE, describeForWaiter, guestStore, record, touch } from '@/lib/guests';

export const dynamic = 'force-dynamic';

const MAX_TURNS = 20;
const MAX_CHARS = 500;

// Throttle (per instance). Each reply costs money; this stops a stuck client or
// a casual flood, not a determined attacker. Everyone on the cafe Wi-Fi shares
// one address, so the tight limit is per table (per address without a table).
// Owners set both on /owner/ai.
const throttled = throttle(10 * 60 * 1000);

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  const rest = () => Response.json({ error: 'Let’s take a short break — try again in a few minutes.' }, { status: 429 });
  const ai = await aiSettings(); // cached
  if (throttled(`ip:${ip}`, ai.perAddress)) return rest();
  if (ai.waiterOff) {
    return Response.json({ error: 'The AI waiter is resting right now. Please ask our staff — they’re happy to help.' }, { status: 503 });
  }

  let body: { messages?: unknown; dishSlug?: unknown; table?: unknown; chatId?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  }

  // Only accept plain-text user/assistant turns, alternating, starting with
  // the guest — never trust a client-built history beyond that.
  const raw = Array.isArray(body.messages) ? body.messages.slice(-MAX_TURNS) : [];
  const turns: { role: 'user' | 'assistant'; text: string }[] = [];
  for (const entry of raw) {
    const role = (entry as { role?: unknown })?.role;
    const text = (entry as { text?: unknown })?.text;
    if ((role !== 'user' && role !== 'assistant') || typeof text !== 'string' || !text.trim()) continue;
    if (turns.length === 0 && role !== 'user') continue;
    if (turns.at(-1)?.role === role) continue;
    turns.push({ role, text: text.trim().slice(0, MAX_CHARS) });
  }
  if (turns.at(-1)?.role !== 'user') {
    return Response.json({ error: 'Say something to the waiter first.' }, { status: 400 });
  }

  const table = typeof body.table === 'string' ? body.table.slice(0, 10) : undefined;
  if (throttled(table ? `table:${table}` : `no-table:${ip}`, ai.perTable)) return rest();
  const menu = await getMenu({ tableNo: table });
  await loadOrderingMode();
  const dish =
    typeof body.dishSlug === 'string' ? await findDish(body.dishSlug, table) : undefined;

  // Guest profile (only with consent). Dishes they ask about count as interest.
  const jar = await cookies();
  const guestId = jar.get(GUEST_COOKIE)?.value;
  const profile = guestId ? await guestStore.get(guestId) : undefined;
  // Signed-in guests: what they told us in their profile, and the bot's memory.
  const known = profile ? knownGuest(profile, { firstTurn: turns.length === 1 }) : null;
  const memory: MemoryState = memoryState(profile);
  let guestNote: string | null = null;
  if (jar.get(CONSENT_COOKIE)?.value === 'yes') {
    if (profile) {
      const question = turns.at(-1)!.text.toLowerCase();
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

  // Loyalty members who said yes: habits, food needs, and one small question per visit.
  const aboutMember = profile ? describeMember(profile, menu) : null;
  const question = profile && turns.length === 1 ? nextQuestion(profile) : undefined;
  if (question) {
    await guestStore.update(profile!.id, p => {
      if (p.member?.consent?.yes) (p.member.asked ??= {})[question.key] = new Date().toISOString();
    }).catch(error => console.error('[waiter] question', error));
  }

  const context = [
    known,
    aboutMember,
    guestNote,
    question ? `After answering, end this reply with one short, friendly question: ${question.ask}. Ask nothing else.` : null,
    `Current time in Hyderabad: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', hour: 'numeric', minute: '2-digit' })}.`,
    table ? `The guest is at table ${table}.` : null,
    table && orderingMode() !== 'off'
      ? 'To order, the guest taps Add on a dish in this app, then opens the order bar at the bottom and taps "Send to kitchen". Once the bill has been asked for, the staff add anything more.'
      : 'To order, the guest tells the staff at the table.',
    dish ? `The guest is looking at the page for "${dish.item.name}" (${dish.category.name}).` : null,
  ].filter(Boolean).join('\n');

  const messages: Message[] = turns.map(t => ({ role: t.role, content: [{ text: t.text }] }));
  const abort = new AbortController();
  const started = Date.now();
  let firstWordMs: number | undefined;
  let failed = false;
  let stuck = false; // thought too long and never got to an answer
  const notes = (await getWaiterNotes()).text;

  // Saved before the stream closes: Amplify doesn't run work after the response.
  const chatId = body.chatId;
  async function saveExchange(reply: string) {
    if (!validChatId(chatId)) return;
    const turn: ChatTurn = { role: 'assistant', text: reply || '(no reply)', at: new Date().toISOString(), firstWordMs, ...(failed || !reply ? { failed: true } : {}) };
    try {
      await logExchange(chatId, {
        guestId: profile?.id, signedIn: !!profile?.account, firstName: profile?.account ? profile.details?.firstName : undefined,
        table, dish: dish?.item.name, model: ai.botModel,
      }, turns.at(-1)!.text, turn);
    } catch (error) {
      console.error('[waiter log]', error);
    }
  }

  const encoder = new TextEncoder();
  const body$ = new ReadableStream<Uint8Array>({
    async start(controller) {
      let reply = '';
      const slow = setTimeout(() => { stuck = true; abort.abort(); }, FIRST_WORD_MS);
      try {
        const response = await bedrock().send(new ConverseStreamCommand({
          modelId: billedModel(ai.botModel),
          system: [
            { text: WAITER_INSTRUCTIONS },
            ...(notes ? [{ text: `Notes from the cafe owner (follow them):\n${notes}` }] : []),
            { text: menuForPrompt(menu) },
            ...menuCachePoint(ai.botModel),
            { text: context },
          ],
          messages,
          inferenceConfig: { maxTokens: REPLY_TOKENS },
          additionalModelRequestFields: effortFields(ai.botModel, ai.botEffort),
        }), { abortSignal: abort.signal });
        for await (const event of response.stream ?? []) {
          if (event.messageStop?.stopReason === 'max_tokens' && !reply.trim()) stuck = true;
          let text = plainText(event.contentBlockDelta?.delta?.text ?? '');
          if (!reply) text = text.trimStart();
          if (text) {
            clearTimeout(slow);
            firstWordMs ??= Date.now() - started;
            reply += text;
            controller.enqueue(encoder.encode(text));
          }
        }
        if (!reply.trim() && !stuck) {
          controller.enqueue(encoder.encode('Sorry, I can’t help with that. Can I suggest something from the menu instead?'));
        }
      } catch (error) {
        if (!abort.signal.aborted && !stuck) {
          failed = true;
          console.error('[waiter]', error);
          controller.enqueue(encoder.encode('\n\nSorry, I lost my train of thought. Please ask me again.'));
        }
      } finally {
        clearTimeout(slow);
        if (stuck && !reply.trim()) {
          failed = true;
          console.error('[waiter] no answer in time', ai.botModel, ai.botEffort);
          try { controller.enqueue(encoder.encode('Sorry, that one is taking me too long. Could you ask it in smaller parts?')); } catch {}
        }
        await saveExchange(reply);
        try { controller.close(); } catch {}
      }
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(body$, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Memory': memory },
  });
}
