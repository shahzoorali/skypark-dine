'use client';

import Link from 'next/link';
import { FoodIcon } from '@/components/FoodIcons';
import { OrderBar } from '@/components/Ordering';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';

type Turn = { role: 'user' | 'assistant'; text: string };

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
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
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
  }, [turns, open]);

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
        body: JSON.stringify({ messages: history, dishSlug, table }),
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
  }

  function close() {
    abortRef.current?.abort();
    dialogRef.current?.close();
  }

  function restart() {
    abortRef.current?.abort();
    setTurns([]);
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
                <p className="chat__sub">Suggestions from today’s menu. To order, tell our staff.</p>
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
                  Hi! Tell me what you’re in the mood for, and I’ll suggest something from today’s menu.
                </p>
              ) : null}
              {turns.map((turn, i) => (
                <p key={i} className={`chat__bubble chat__bubble--${turn.role}`}>
                  {turn.role === 'assistant' ? (
                    turn.text ? <Linked text={turn.text} dishes={dishes} table={table} /> : <Dots />
                  ) : (
                    turn.text
                  )}
                </p>
              ))}
              {error ? <p className="chat__error" role="alert">{error}</p> : null}
              {memory === 'ask' && !busy ? (
                <div className="chat__memory">
                  <strong>🧠 Remember what you like for next time?</strong>
                  <div>
                    <button type="button" className="chat__chip chat__chip--yes" onClick={() => answerMemory(true)}>Yes, remember</button>
                    <button type="button" className="chat__chip" onClick={() => answerMemory(false)}>Not now</button>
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
            <p className="chat__disclaimer">AI can make mistakes. Check allergens with our staff.</p>
          </div>
        </dialog>
      ) : null}
    </>
  );
}

/** Turns dish names in a reply into links to their pages. */
function Linked({ text, dishes, table }: { text: string; dishes: WaiterDish[]; table?: string }) {
  const pattern = useMemo(() => {
    const names = dishes
      .map(dish => dish.name)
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
