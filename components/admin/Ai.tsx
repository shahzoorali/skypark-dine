'use client';

import { useState } from 'react';
import { post, Switch, useAction, useDesk } from './client';
import { Card } from './ui';

const URL = '/api/owner/ai';
type Saved = { changed: string[] };
const saved = (r: Saved) => (r.changed.length ? 'Saved. Guests get it within 30 seconds.' : 'Nothing changed.');

export function WaiterSwitch({ off, canSave }: { off: boolean; canSave: boolean }) {
  const { ask } = useDesk();
  const { busy, run } = useAction();
  return (
    <Card>
      <div className="a-setting">
        <div><h2>AI waiter for guests</h2><p className="a-note" style={{ marginTop: 4 }}>{off ? 'Off. Guests are told it’s resting and to ask your staff.' : 'On. Guests can ask it about the menu.'}</p></div>
        <Switch on={!off} label="AI waiter for guests" disabled={!canSave || busy} onChange={async () => {
          if (off || (await ask({ title: 'Switch the AI waiter off?', text: 'Every guest will be told to ask your staff instead.', yes: 'Switch off', danger: true }))) await run(() => post<Saved>(URL, { action: 'save', waiterOff: !off }), off ? 'The AI waiter is on.' : 'The AI waiter is off.');
        }} />
      </div>
    </Card>
  );
}

/** Standing instructions, added to every waiter chat. */
export function Instructions({ initial, changed }: { initial: string; changed?: string }) {
  const { busy, run } = useAction();
  const [text, setText] = useState(initial);
  return (
    <Card title="Instructions" side={changed ? `Changed ${changed}` : undefined}>
      <form className="a-form" onSubmit={e => { e.preventDefault(); void run(() => post('/api/owner/chats', { action: 'notes', text }), 'Saved. The waiter follows it from the next message.'); }}>
        <label className="a-field"><span>Added to every chat. Push a dish, correct a mistake, or say what’s out today.</span>
          <textarea className="a-in" aria-label="Instructions" value={text} onChange={e => setText(e.target.value)} rows={6} maxLength={3000} placeholder={'Dessert of the week is the Biscoff Cheesecake. Suggest it first.\nWe are out of oat milk today.'} />
        </label>
        <div className="a-row"><button className="a-btn a-btn--main" disabled={busy || text.trim() === initial.trim()}>Save instructions</button><span className="a-note">{text.length.toLocaleString('en-IN')} of 3,000 characters</span></div>
      </form>
    </Card>
  );
}

type Reply = { reply: string; firstWordMs?: number; totalMs: number; inputTokens?: number; outputTokens?: number };
export function TestWaiter({ models, efforts, current }: { models: Model[]; efforts: string[]; current: Picked }) {
  const [model, setModel] = useState(current.botModel);
  const [effort, setEffort] = useState(current.botEffort);
  const [question, setQuestion] = useState('What would you recommend for a spicy vegetarian lunch?');
  const [got, setGot] = useState<Reply>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Card title="Try it" side="Doesn’t change what guests get">
      <form className="a-form" onSubmit={async e => {
        e.preventDefault(); setBusy(true); setError(''); setGot(undefined);
        try { setGot(await post<Reply>(URL, { action: 'test', model, effort, question })); } catch (x) { setError((x as Error).message); }
        setBusy(false);
      }}>
        <div className="a-fields">
          <label className="a-field">Model<select className="a-in" value={model} disabled={busy} onChange={e => { setModel(e.target.value); setGot(undefined); setError(''); }}>{models.map(m => <option key={m.id} value={m.id}>{m.label}{m.id === current.botModel ? ' (in use)' : ''}</option>)}</select></label>
          <label className="a-field">Thinking<select className="a-in" value={effort} disabled={busy} onChange={e => { setEffort(e.target.value); setGot(undefined); setError(''); }}>{efforts.map(x => <option key={x} value={x}>{x[0].toUpperCase() + x.slice(1)}</option>)}</select></label>
        </div>
        <label className="a-field">Question<input className="a-in" value={question} maxLength={300} onChange={e => setQuestion(e.target.value)} /><span>Uses the real menu and your saved instructions. Not kept as a chat. Billed like a guest’s question.</span></label>
        <div><button className="a-btn" disabled={busy || !question.trim()}>{busy ? 'Asking…' : 'Ask'}</button></div>
        <div aria-live="polite">
          {error ? <div className="a-notice a-bad">{error}</div> : null}
          {got ? <div className="a-turn" style={{ maxWidth: 'none' }}><p>{got.reply}</p><small>First word in {((got.firstWordMs ?? got.totalMs) / 1000).toFixed(1)} s, finished in {(got.totalMs / 1000).toFixed(1)} s{got.inputTokens ? `, ${(got.inputTokens + (got.outputTokens ?? 0)).toLocaleString('en-IN')} tokens` : ''}</small></div> : null}
        </div>
      </form>
    </Card>
  );
}

type Model = { id: string; label: string; note: string };
type Picked = { botModel: string; botEffort: string; memoryModel: string };
export function Models({ models, efforts, current, canSave }: { models: Model[]; efforts: string[]; current: Picked; canSave: boolean }) {
  const { busy, run } = useAction();
  const [form, setForm] = useState(current);
  const dirty = (Object.keys(form) as (keyof Picked)[]).some(k => form[k] !== current[k]);
  const pick = (k: keyof Picked) => (e: React.ChangeEvent<HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });
  return (
    <Card title="Models">
      <div className="a-form">
        <div className="a-fields">
          <label className="a-field">Waiter<select className="a-in" value={form.botModel} disabled={!canSave} onChange={pick('botModel')}>{models.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select><span>{models.find(m => m.id === form.botModel)?.note}</span></label>
          <label className="a-field">Thinking<select className="a-in" value={form.botEffort} disabled={!canSave} onChange={pick('botEffort')}>{efforts.map(e => <option key={e} value={e}>{e[0].toUpperCase() + e.slice(1)}</option>)}</select><span>Low answers fastest. Higher is more careful, but guests wait longer.</span></label>
          <label className="a-field">Memory<select className="a-in" value={form.memoryModel} disabled={!canSave} onChange={pick('memoryModel')}>{models.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select><span>Learns what guests like after a chat. Nobody waits for it.</span></label>
        </div>
        {canSave ? <Buttons dirty={dirty} busy={busy} save={() => run(() => post<Saved>(URL, { action: 'save', ...form }), saved)} undo={() => setForm(current)} label="Save models" /> : null}
      </div>
    </Card>
  );
}

type Range = { min: number; max: number; standard: number };
type Pair = { perTable: number; perAddress: number };
export function Limits({ current, limits, canSave }: { current: Pair; limits: { perTable: Range; perAddress: Range }; canSave: boolean }) {
  const { busy, run } = useAction();
  const [table, setTable] = useState(String(current.perTable));
  const [address, setAddress] = useState(String(current.perAddress));
  const dirty = Number(table) !== current.perTable || Number(address) !== current.perAddress;
  const field = (name: string, note: string, value: string, set: (v: string) => void, r: Range) => (
    <label className="a-field">{name}<input className="a-in" inputMode="numeric" maxLength={4} value={value} disabled={!canSave} onChange={e => set(e.target.value.replace(/\D/g, ''))} /><span>{note} {r.min} to {r.max.toLocaleString('en-IN')}, normally {r.standard}.</span></label>
  );
  return (
    <Card title="Question limits" side="every 10 minutes">
      <div className="a-form">
        <div className="a-fields">
          {field('Per table', 'Shared by the whole table.', table, setTable, limits.perTable)}
          {field('Per internet connection', 'Everyone on the cafe Wi-Fi together.', address, setAddress, limits.perAddress)}
        </div>
        <p className="a-note">Over the limit, guests are asked to take a short break. Every answer costs money.</p>
        {canSave ? <Buttons dirty={dirty} busy={busy} label="Save limits" undo={() => { setTable(String(current.perTable)); setAddress(String(current.perAddress)); }}
          save={() => run(() => post<Saved>(URL, { action: 'save', perTable: Number(table), perAddress: Number(address) }), saved)} /> : null}
      </div>
    </Card>
  );
}

function Buttons({ dirty, busy, save, undo, label }: { dirty: boolean; busy: boolean; save: () => void; undo: () => void; label: string }) {
  return <div className="a-row"><button className="a-btn a-btn--main" disabled={busy || !dirty} onClick={save}>{label}</button>{dirty ? <button className="a-btn" onClick={undo}>Undo</button> : null}</div>;
}
