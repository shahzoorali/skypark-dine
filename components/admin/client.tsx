'use client';

import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

/** POST to an admin API. Throws an Error with a sentence that can be shown. */
export async function post<T = Record<string, unknown>>(url: string, body: unknown = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error('No connection. Check the internet and try again.');
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? 'Something went wrong. Try again.');
  return data as T;
}

interface Ask { title: string; text?: ReactNode; yes: string; danger?: boolean }
interface Desk { say: (text: string, bad?: boolean) => void; ask: (a: Ask) => Promise<boolean> }
const DeskContext = createContext<Desk>({ say: () => {}, ask: async () => false });
/** Short messages (say) and yes/no questions (ask). */
export const useDesk = () => useContext(DeskContext);

export function DeskProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; text: string; bad?: boolean }[]>([]);
  const [question, setQuestion] = useState<Ask>();
  const answer = useRef<(yes: boolean) => void>(undefined);
  const dialog = useRef<HTMLDialogElement>(null);
  const next = useRef(0);

  const say = useCallback((text: string, bad?: boolean) => {
    const id = ++next.current;
    setToasts(t => [...t.slice(-2), { id, text, bad }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), bad ? 9000 : 5000);
  }, []);
  const ask = useCallback((a: Ask) => new Promise<boolean>(resolve => {
    answer.current?.(false);
    answer.current = resolve;
    setQuestion(a);
    dialog.current?.showModal();
  }), []);
  const finish = (yes: boolean) => { answer.current?.(yes); answer.current = undefined; dialog.current?.close(); };
  const [desk] = useState<Desk>(() => ({ say, ask }));

  return (
    <DeskContext.Provider value={desk}>
      {children}
      <dialog ref={dialog} className="a-dialog" aria-labelledby="a-ask" onClose={() => finish(false)}>
        <h2 id="a-ask">{question?.title}</h2>
        {question?.text ? <p>{question.text}</p> : null}
        <div className="a-row">
          <button className="a-btn" onClick={() => finish(false)}>Cancel</button>
          <button className={`a-btn ${question?.danger ? 'a-btn--bad' : 'a-btn--main'}`} onClick={() => finish(true)}>{question?.yes}</button>
        </div>
      </dialog>
      <div className="a-toasts" role="status">{toasts.map(t => <div key={t.id} className={`a-toast${t.bad ? ' a-toast--bad' : ''}`}>{t.text}</div>)}</div>
    </DeskContext.Provider>
  );
}

/** Runs one admin action at a time: shows the result, reloads the page's data. */
export function useAction() {
  const router = useRouter();
  const { say } = useDesk();
  const [busy, setBusy] = useState(false);
  const run = async <T,>(work: () => Promise<T>, done?: string | ((r: T) => string)): Promise<T | undefined> => {
    setBusy(true);
    try {
      const r = await work();
      if (done) say(typeof done === 'string' ? done : done(r));
      router.refresh();
      return r;
    } catch (e) {
      say((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

/**
 * Re-reads the page while it is on screen, and at once when it shows an old copy (`at`: when it was made).
 * Asks the server first: refreshing during an outage would replace the page with the browser's error page.
 */
export function AutoRefresh({ seconds, at }: { seconds: number; at: string }) {
  const router = useRouter();
  const made = useRef(at);
  const [lost, setLost] = useState(false);
  useEffect(() => { made.current = at; }, [at]);
  useEffect(() => {
    let on = true, asking = false;
    const go = async () => {
      if (document.hidden || asking) return;
      asking = true;
      // 401 counts as an answer: the refresh then leads to the sign-in page.
      const up = await fetch('/api/owner/ping', { cache: 'no-store', signal: AbortSignal.timeout(8000) }).then(r => r.ok || r.status === 401, () => false);
      asking = false;
      if (!on) return;
      setLost(!up);
      if (up) router.refresh();
    };
    // The browser may show a page it kept from up to 30 s ago.
    const ifOld = () => { if (Date.now() - Date.parse(made.current) > 5000) void go(); };
    ifOld();
    const timer = setInterval(go, seconds * 1000);
    document.addEventListener('visibilitychange', ifOld);
    return () => { on = false; clearInterval(timer); document.removeEventListener('visibilitychange', ifOld); };
  }, [router, seconds]);
  return lost ? <div className="a-notice a-bad" role="alert">Not connected, so this page may be out of date. Trying again by itself.</div> : null;
}

export function Switch({ on, label, disabled, onChange }: { on: boolean; label: string; disabled?: boolean; onChange: () => void }) {
  return <button type="button" role="switch" className="a-switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onChange} />;
}
