'use client';

import { outsideLinks } from '@/config/business';
import Link from 'next/link';
import { FoodIcon } from '@/components/FoodIcons';
import { useGuest } from '@/components/Guest';
import { memberPost } from '@/components/Member';
import { OrderBar, useTableSession } from '@/components/Ordering';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';

type Turn = { role: 'user' | 'assistant'; text: string; rating?: 1 | -1; reason?: string };

const CHAT_ID_KEY = 'skypark-waiter-chat';
const newChatId = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
function chatId(): string {
  try {
    let id = sessionStorage.getItem(CHAT_ID_KEY);
    if (!id) sessionStorage.setItem(CHAT_ID_KEY, (id = newChatId()));
    return id;
  } catch {
    return newChatId();
  }
}
const BAD_REASONS = ['Wrong dish', 'Not on the menu', 'Wrong info', 'Not helpful'];

export interface WaiterDish {
  name: string;
  slug: string;
}

const STORAGE_KEY = 'skypark-waiter';

/**
 * AI waiter: a bottom bar that opens a chat sheet. The conversation is kept
 * in sessionStorage so it carries on as the guest moves between the menu and
 * dish pages, and is gone when they close the tab.
 */
export function AiWaiter({
  dishes,
  dishSlug,
  dishName,
  table,
}: {
  dishes: WaiterDish[];
  dishSlug?: string;
  dishName?: string;
  table?: string;
}) {
  const canOrder = Boolean(useTableSession(table)?.enabled);
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const { hello, reload } = useGuest();
  /** A food need heard in this chat: saved only if they say yes. */
  const [need, setNeed] = useState<string>();
  const [memory, setMemory] = useState<'off' | 'ask' | 'on'>('off');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  function openChat() {
    // Pick up the conversation from another page in this visit.
    if (turns.length === 0) {
      try {
        const saved = sessionStorage.getItem(STORAGE_KEY);
        if (saved) setTurns(JSON.parse(saved));
      } catch {}
    }
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(turns.slice(-20)));
    } catch {}
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [turns, open, need, memory]); // the questions below the chat must be in view too

  useEffect(() => {
    if (open) dialogRef.current?.showModal();
  }, [open]);

  const suggestions = dishName
    ? [`What goes well with the ${dishName}?`, 'Is this spicy?', 'Something similar but veg?']
    : ['What do you recommend?', 'Something veg and spicy', 'A drink to start with', 'Suggest a dessert'];

  async function ask(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    setError(undefined);
    setInput('');
    const history: Turn[] = [...turns, { role: 'user', text: question }];
    setTurns([...history, { role: 'assistant', text: '' }]);
    setBusy(true);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch('/api/waiter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history.map(({ role, text }) => ({ role, text })), dishSlug, table, chatId: chatId() }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error ?? 'The waiter is busy right now. Please try again.');
      }
      const state = response.headers.get('X-Memory');
      if (state === 'ask' || state === 'on' || state === 'off') setMemory(state);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let reply = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        reply += decoder.decode(value, { stream: true });
        setTurns([...history, { role: 'assistant', text: reply }]);
      }
      // Let the waiter quietly note what it learned (signed-in guests who said yes).
      if (state === 'on' && reply.trim()) {
        fetch('/api/memory', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'learn', chatId: chatId() }),
          keepalive: true,
        }).then(r => r.json()).then(r => { if (r.needs?.[0]) setNeed(r.needs[0]); }).catch(() => {});
      }
    } catch (caught) {
      if ((caught as Error).name === 'AbortError') return;
      setTurns(history.slice(0, -1));
      setInput(question);
      setError((caught as Error).message || 'No connection. Please try again.');
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  async function answerMemory(yes: boolean) {
    setMemory(yes ? 'on' : 'off');
    await fetch('/api/memory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'consent', yes }),
    }).catch(() => {});
    await reload(); // a member's visit to this table counts from their yes
  }

  function close() {
    abortRef.current?.abort();
    dialogRef.current?.close();
  }

  function rate(index: number, rating: 1 | -1 | undefined, reason?: string) {
    const replyIndex = turns.slice(0, index + 1).filter(t => t.role === 'assistant').length - 1;
    setTurns(turns.map((t, i) => (i === index ? { ...t, rating, reason } : t)));
    fetch('/api/waiter/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chatId: chatId(), reply: replyIndex, rating: rating ?? null, reason }),
    }).catch(() => {});
  }

  function restart() {
    try { sessionStorage.removeItem(CHAT_ID_KEY); } catch {}
    abortRef.current?.abort();
    setTurns([]);
    setNeed(undefined);
    setError(undefined);
  }

  return (
    <>
      <div className="waiter">
        <OrderBar table={table} />
        <button className="waiter__btn waiter__btn--ai" type="button" onClick={openChat}>
          <FoodIcon name="bell" size={30} className="waiter__icon" />
          Ask our AI waiter what to order
        </button>
      </div>

      {open ? (
        <dialog
          ref={dialogRef}
          className="chat"
          aria-label="AI waiter"
          onClose={() => setOpen(false)}
          onClick={event => {
            if (event.target === dialogRef.current) close();
          }}
        >
          <div className="chat__sheet">
            <div className="chat__head">
              <div>
                <h2 className="chat__title">Your AI waiter</h2>
                <p className="chat__sub">Suggestions from today’s menu. {canOrder ? 'Tap a dish name, then Add.' : 'To order, tell our staff.'}</p>
              </div>
              {memory === 'on' ? <Link className="chat__link" href="/memory">🧠 Memory</Link> : null}
              {turns.length ? (
                <button type="button" className="chat__link" onClick={restart}>New chat</button>
              ) : null}
              <button type="button" className="ar-dialog__close" onClick={close} aria-label="Close">×</button>
            </div>

            <div className="chat__log" ref={logRef} aria-live="polite">
              {turns.length === 0 ? (
                <p className="chat__bubble chat__bubble--assistant">
                  {hello ?? 'Hi! Tell me what you’re in the mood for, and I’ll suggest something from today’s menu.'}
                </p>
              ) : null}
              {turns.map((turn, i) => (
                <Fragment key={i}>
                  <p className={`chat__bubble chat__bubble--${turn.role}`}>
                    {turn.role === 'assistant' ? (
                      turn.text ? <Linked text={turn.text} dishes={dishes} table={table} /> : <Dots />
                    ) : (
                      turn.text
                    )}
                  </p>
                  {turn.role === 'assistant' && turn.text && !(busy && i === turns.length - 1) ? (
                    <div className="chat__rate">
                      <button type="button" aria-label="Good answer" aria-pressed={turn.rating === 1}
                        className={turn.rating === 1 ? 'is-on' : ''} onClick={() => rate(i, turn.rating === 1 ? undefined : 1)}>👍</button>
                      <button type="button" aria-label="Bad answer" aria-pressed={turn.rating === -1}
                        className={turn.rating === -1 ? 'is-on' : ''} onClick={() => rate(i, turn.rating === -1 ? undefined : -1)}>👎</button>
                      {turn.rating === -1 && !turn.reason ? BAD_REASONS.map(r => (
                        <button key={r} type="button" className="chat__reason" onClick={() => rate(i, -1, r)}>{r}</button>
                      )) : null}
                      {turn.rating ? <span className="chat__thanks">{turn.reason ? `${turn.reason} · ` : ''}Thanks!</span> : null}
                    </div>
                  ) : null}
                </Fragment>
              ))}
              {error ? <p className="chat__error" role="alert">{error}</p> : null}
              {need && !busy ? (
                <div className="chat__memory">
                  <strong>Shall I remember “{need}” for next time?</strong>
                  <div>
                    {[true, false].map(yes => (
                      <button key={String(yes)} type="button" className={`chat__chip${yes ? ' chat__chip--yes' : ''}`}
                        onClick={() => { setNeed(undefined); memberPost({ action: 'need', need, yes }).catch(() => setError('That didn’t save. You can add it on the Memory page.')); }}>{yes ? 'Yes, remember' : 'No'}</button>
                    ))}
                  </div>
                </div>
              ) : null}
              {memory === 'ask' && !busy ? (
                <div className="chat__memory">
                  <strong>🧠 Remember your visits and what you like for next time?</strong>
                  <div>
                    <button type="button" className="chat__chip chat__chip--yes" onClick={() => answerMemory(true)}>Yes, remember</button>
                    <button type="button" className="chat__chip" onClick={() => answerMemory(false)}>No thanks</button>
                  </div>
                </div>
              ) : null}
            </div>

            {!busy && (turns.length === 0 || turns.at(-1)?.role === 'assistant') ? (
              <div className="chat__chips">
                {(turns.length ? ['What should I order next?', 'Suggest a dessert', 'Something lighter?'] : suggestions).map(s => (
                  <button key={s} type="button" className="chat__chip" onClick={() => ask(s)}>{s}</button>
                ))}
              </div>
            ) : null}

            <form
              className="chat__form"
              onSubmit={event => {
                event.preventDefault();
                ask(input);
              }}
            >
              <input
                value={input}
                onChange={event => setInput(event.target.value)}
                placeholder="Ask about any dish…"
                maxLength={500}
                aria-label="Message the AI waiter"
                enterKeyHint="send"
              />
              <button type="submit" className="chat__send" disabled={busy || !input.trim()} aria-label="Send">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </form>
            <p className="chat__disclaimer">AI can make mistakes. Check allergens with our staff. Chats are kept 90 days to improve the waiter.</p>
          </div>
        </dialog>
      ) : null}
    </>
  );
}

/** Turns dish names in a reply into links to their pages, and a few fixed names (Zomato, Swiggy, @skyparkcafe) into outside links. */
function Linked({ text, dishes, table }: { text: string; dishes: WaiterDish[]; table?: string }) {
  const pattern = useMemo(() => {
    const names = [...Object.keys(outsideLinks), ...dishes.map(dish => dish.name)]
      .filter(name => name.length > 3)
      .sort((a, b) => b.length - a.length)
      .map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return names.length ? new RegExp(`(${names.join('|')})`, 'gi') : null;
  }, [dishes]);

  if (!pattern) return <>{text}</>;
  const bySlug = new Map(dishes.map(dish => [dish.name.toLowerCase(), dish.slug]));
  return (
    <>
      {text.split(pattern).map((part, i) => {
        const outside = i % 2 === 1 ? OUTSIDE.get(part.toLowerCase()) : undefined;
        if (outside) return <a key={i} className="chat__dish" href={outside} target="_blank" rel="noopener noreferrer">{part}</a>;
        const slug = i % 2 === 1 ? bySlug.get(part.toLowerCase()) : undefined;
        return slug ? (
          <Link key={i} className="chat__dish" href={`/dish/${slug}${table ? `?table=${encodeURIComponent(table)}` : ''}`}>
            {part}
          </Link>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        );
      })}
    </>
  );
}

const OUTSIDE = new Map(Object.entries(outsideLinks).map(([k, v]) => [k.toLowerCase(), v]));

function Dots() {
  return <span className="chat__dots" aria-label="Thinking"><i /><i /><i /></span>;
}

function SparkIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
      <path d="M12 2l1.8 5.6L19.5 9.5l-5.7 1.9L12 17l-1.8-5.6L4.5 9.5l5.7-1.9z" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" opacity=".7" />
    </svg>
  );
}
