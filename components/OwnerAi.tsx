'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Model = { id: string; label: string; note: string };
type Current = { botModel: string; botEffort: string; memoryModel: string; waiterOff: boolean };

async function post(body: unknown) {
  const r = await fetch('/api/owner/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? 'Something went wrong.');
  return data;
}

const secs = (ms?: number) => (ms === undefined ? '—' : `${(ms / 1000).toFixed(1)} s`);

export function AiSettingsForm({ models, efforts, current, canSave }: { models: Model[]; efforts: string[]; current: Current; canSave: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState(current);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [question, setQuestion] = useState('What would you recommend for a spicy vegetarian lunch?');
  const [test, setTest] = useState<{ reply: string; firstWordMs?: number; totalMs: number; inputTokens?: number; cachedTokens?: number; outputTokens?: number; model: string; effort: string }>();
  const [testError, setTestError] = useState('');
  const [testing, setTesting] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(current);

  const save = async (change: Partial<Current>) => {
    setBusy(true); setMsg('');
    try {
      const r = await post({ action: 'save', ...change });
      setMsg(r.changed.length ? `Saved: ${r.changed.join('; ')}. Live within 30 s.` : 'Nothing changed.');
      router.refresh();
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  };

  const runTest = async () => {
    setTesting(true); setTestError(''); setTest(undefined);
    try { setTest({ ...(await post({ action: 'test', model: form.botModel, effort: form.botEffort, question })), model: form.botModel, effort: form.botEffort }); }
    catch (e) { setTestError((e as Error).message); }
    setTesting(false);
  };

  const label = (id: string) => models.find(m => m.id === id)?.label ?? id;

  return (
    <>
      <section className="owner__card">
        <h2 className="owner__h2">AI waiter for guests</h2>
        <p className="owner__fine">{current.waiterOff ? '🔴 Switched OFF — guests see “The AI waiter is resting right now. Please ask our staff.”' : '🟢 On'}</p>
        {canSave ? (
          <button className={`owner__btn${current.waiterOff ? ' owner__btn--ok' : ' oguest__danger'}`} disabled={busy}
            onClick={() => { if (current.waiterOff || confirm('Switch the AI waiter off for every guest?')) save({ waiterOff: !current.waiterOff }); }}>
            {current.waiterOff ? 'Switch the waiter back on' : 'Switch the waiter off'}
          </button>
        ) : null}
      </section>

      <section className="owner__card">
        <h2 className="owner__h2">Models</h2>
        <div className="oai__grid">
          <label>Waiter model
            <select value={form.botModel} disabled={!canSave} onChange={e => setForm({ ...form, botModel: e.target.value })}>
              {models.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            <span className="owner__muted">{models.find(m => m.id === form.botModel)?.note}</span>
          </label>
          <label>Thinking before answering
            <select value={form.botEffort} disabled={!canSave} onChange={e => setForm({ ...form, botEffort: e.target.value })}>
              {efforts.map(e => <option key={e} value={e}>{e}</option>)}
            </select>
            <span className="owner__muted">Low answers fastest. Higher can be more careful but guests wait longer.</span>
          </label>
          <label>Memory model (learns guest likes after a chat)
            <select value={form.memoryModel} disabled={!canSave} onChange={e => setForm({ ...form, memoryModel: e.target.value })}>
              {models.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            <span className="owner__muted">Runs quietly after replies; guests don&apos;t wait for it.</span>
          </label>
        </div>
        {canSave ? (
          <div className="ochat__row" style={{ marginTop: 12 }}>
            <button className="owner__btn owner__btn--ok" disabled={busy || !dirty}
              onClick={() => save({ botModel: form.botModel, botEffort: form.botEffort, memoryModel: form.memoryModel })}>Save</button>
            {dirty ? <button className="owner__btn" onClick={() => setForm(current)}>Undo changes</button> : null}
            {dirty ? <span className="owner__muted">Test it below before saving.</span> : null}
          </div>
        ) : <p className="owner__fine">Only owners can change these. You can still test.</p>}
        {msg ? <p className="owner__fine">{msg}</p> : null}
      </section>

      <section className="owner__card">
        <h2 className="owner__h2">Test the waiter</h2>
        <p className="owner__fine">Asks <strong>{label(form.botModel)}</strong> (thinking: {form.botEffort}) with the real menu and your instructions. Not saved as a chat; each test costs a fraction of a rupee.</p>
        <textarea className="oguest__input" rows={2} maxLength={300} value={question} onChange={e => setQuestion(e.target.value)} aria-label="Test question" />
        <div className="ochat__row" style={{ marginTop: 8 }}>
          <button className="owner__btn owner__btn--ok" disabled={testing || !question.trim()} onClick={runTest}>{testing ? 'Asking…' : 'Run test'}</button>
        </div>
        {testError ? <p className="order__error">{testError}</p> : null}
        {test ? (
          <div className="oai__result">
            <p className="owner__muted">{label(test.model)} · {test.effort} · first word {secs(test.firstWordMs)} · full reply {secs(test.totalMs)}
              {test.inputTokens ? ` · ${test.inputTokens.toLocaleString('en-IN')} in${test.cachedTokens ? ` (${test.cachedTokens.toLocaleString('en-IN')} cached)` : ''} / ${test.outputTokens?.toLocaleString('en-IN')} out tokens` : ''}</p>
            <p className="oai__reply">{test.reply}</p>
          </div>
        ) : null}
      </section>
    </>
  );
}

type Range = { min: number; max: number; standard: number };
type Limits = { perTable: number; perAddress: number };

export function AiLimitsForm({ current, limits, canSave }: { current: Limits; limits: { perTable: Range; perAddress: Range }; canSave: boolean }) {
  const router = useRouter();
  const [table, setTable] = useState(String(current.perTable));
  const [address, setAddress] = useState(String(current.perAddress));
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const dirty = Number(table) !== current.perTable || Number(address) !== current.perAddress;

  const save = async () => {
    setBusy(true); setMsg('');
    try {
      const r = await post({ action: 'save', perTable: Number(table), perAddress: Number(address) });
      setMsg(r.changed.length ? `Saved: ${r.changed.join('; ')}. Live within 30 s.` : 'Nothing changed.');
      router.refresh();
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  };

  const field = (label: string, note: string, value: string, set: (v: string) => void, r: Range) => (
    <label>{label}
      <input className="oguest__input" inputMode="numeric" maxLength={4} value={value} disabled={!canSave} onChange={e => set(e.target.value.replace(/\D/g, ''))} />
      <span className="owner__muted">{note} {r.min} to {r.max}; normally {r.standard}.</span>
    </label>
  );

  return (
    <section className="owner__card">
      <h2 className="owner__h2">Question limits, every 10 minutes</h2>
      <p className="owner__fine">Over the limit, guests see “Let’s take a short break”. Each answer costs money, so higher limits can cost more.</p>
      <div className="oai__grid">
        {field('Per table', 'Shared by everyone at the table.', table, setTable, limits.perTable)}
        {field('Per internet connection', 'Everyone on the cafe Wi-Fi together.', address, setAddress, limits.perAddress)}
      </div>
      {canSave ? (
        <div className="ochat__row" style={{ marginTop: 12 }}>
          <button className="owner__btn owner__btn--ok" disabled={busy || !dirty} onClick={save}>Save limits</button>
          {dirty ? <button className="owner__btn" onClick={() => { setTable(String(current.perTable)); setAddress(String(current.perAddress)); setMsg(''); }}>Undo changes</button> : null}
        </div>
      ) : <p className="owner__fine">Only owners can change these.</p>}
      {msg ? <p className="owner__fine" role="status">{msg}</p> : null}
    </section>
  );
}
