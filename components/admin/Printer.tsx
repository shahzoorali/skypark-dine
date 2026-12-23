'use client';

import { useEffect, useState } from 'react';
import { post, useAction, useDesk } from './client';
import { Card } from './ui';

const API = '/api/owner/printer';

/** First-time set-up: download, code, choose the printer. The page changes by itself once the program connects. */
export function ConnectPrinter({ file, version }: { file: string; version: string }) {
  const { say } = useDesk();
  const [made, setMade] = useState<{ code: string; until: number }>();
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!made) return;
    const tick = () => { const s = Math.ceil((made.until - Date.now()) / 1000); if (s <= 0) setMade(undefined); else setLeft(s); };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [made]);
  const make = async () => {
    setBusy(true);
    try { setMade(await post<{ code: string; until: number }>(API, { action: 'code' })); } catch (e) { say((e as Error).message, true); } finally { setBusy(false); }
  };
  return (
    <Card title="Connect the POS computer">
      <ol className="a-steps">
        <li>On the POS computer, open this page and <a className="a-link" href={file} download>download the program</a> (Windows 10 or 11, version {version}). Open it. If Windows says it doesn’t know the publisher, choose <b>More info</b>, then <b>Run anyway</b>.</li>
        <li>Make a code and type it into the program.</li>
        <li>Choose the billing counter printer in the program and press <b>Test print</b>.</li>
      </ol>
      {made ? (
        <div className="a-notice a-notice--plain a-code"><span>Code</span><strong>{made.code.slice(0, 4)} {made.code.slice(4)}</strong><span className="a-note">Works once, for {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')} more.</span></div>
      ) : <div className="a-row"><button className="a-btn a-btn--main" disabled={busy} onClick={make}>{busy ? 'Making…' : 'Make a code'}</button></div>}
    </Card>
  );
}

export function PrinterButtons({ owner, pc }: { owner: boolean; pc: string }) {
  const { busy, run } = useAction();
  const { ask } = useDesk();
  const off = async () => {
    if (await ask({ title: `Disconnect ${pc}?`, text: 'Paid slips stop printing until a computer is connected again with a new code.', yes: 'Disconnect', danger: true })) await run(() => post(API, { action: 'disconnect' }), 'Disconnected.');
  };
  return (
    <div className="a-row" style={{ marginTop: 16 }}>
      <button className="a-btn a-btn--main" disabled={busy} onClick={() => run(() => post(API, { action: 'test' }), 'Test slip sent.')}>Send a test slip</button>
      {owner ? <button className="a-btn" disabled={busy} onClick={off}>Disconnect</button> : null}
    </div>
  );
}

export function ReprintButton({ id, again }: { id: string; again: boolean }) {
  const { busy, run } = useAction();
  return <button className="a-btn" disabled={busy} onClick={() => run(() => post(API, { action: 'reprint', id }), 'Sent to the printer.')}>{again ? 'Print again' : 'Try again'}</button>;
}
