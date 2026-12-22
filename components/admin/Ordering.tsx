'use client';

import { useState } from 'react';
import { post, Switch, useAction, useDesk } from './client';
import { Card, Notice, Pill } from './ui';

type Mode = 'off' | 'mock' | 'live';
const INFO: Record<Mode, { label: string; text: string }> = {
  off: { label: 'Off', text: 'Guests can read the menu but can’t order or pay. Tables already open stop too.' },
  mock: { label: 'Test', text: 'Everything works, but nothing reaches the kitchen and no real money moves.' },
  live: { label: 'Live', text: 'Orders print in the kitchen and guests pay real money.' },
};

export function ModeCard({ current, canSave, blockers, open, changed }: { current: Mode; canSave: boolean; blockers: string[]; open: { mock: number; live: number }; changed: string }) {
  const { busy, run } = useAction();
  const [pick, setPick] = useState<Mode>(current);
  const [typed, setTyped] = useState('');
  const blocked = pick === 'live' && current !== 'live' && blockers.length > 0;
  const ready = pick !== current && !blocked && (pick !== 'live' || typed === 'LIVE');
  const save = async () => {
    if (await run(() => post('/api/owner/mode', { mode: pick, confirm: typed }), `Ordering is now ${INFO[pick].label.toLowerCase()}. Every phone follows within 15 seconds.`)) setTyped('');
  };
  return (
    <Card title={<>Ordering mode <Pill tone={current === 'live' ? 'ok' : current === 'mock' ? 'warn' : 'bad'}>{INFO[current].label}</Pill></>} side={changed}>
      <div className="a-form">
        <div role="radiogroup" aria-label="Ordering mode" className="a-form" style={{ gap: 8 }}>
          {(Object.keys(INFO) as Mode[]).map(m => (
            <label key={m} className={`a-choice${pick === m ? ' is-on' : ''}`}>
              <input type="radio" name="mode" checked={pick === m} disabled={!canSave} onChange={() => { setPick(m); setTyped(''); }} />
              <span><b>{INFO[m].label}{m === current ? ' (now)' : ''}</b><span>{INFO[m].text}</span></span>
            </label>
          ))}
        </div>
        {blocked ? <Notice tone="bad">Live can’t be switched on yet. Set these on the server first:<ul>{blockers.map(b => <li key={b}>{b}</li>)}</ul></Notice> : null}
        {pick === 'live' && !blocked && current !== 'live' ? <label className="a-field">Type LIVE to confirm<input className="a-in a-in--short" value={typed} autoComplete="off" onChange={e => setTyped(e.target.value.trim())} /><span>Real orders and real payments start at once.</span></label> : null}
        {pick !== current ? <div className="a-row"><button className="a-btn a-btn--main" disabled={busy || !ready} onClick={save}>{busy ? 'Switching…' : `Switch to ${INFO[pick].label.toLowerCase()}`}</button><button className="a-btn" onClick={() => setPick(current)}>Cancel</button></div> : null}
        <p className="a-note">Open now: {open.live} live and {open.mock} test tables. A table keeps the mode it opened in until it closes, so a test bill never turns into a real one.</p>
      </div>
    </Card>
  );
}

interface Setting { on: boolean; lat: number; lng: number; radius: number }
const R = 6_371_000, RAD = Math.PI / 180;
/** Metres; close enough at this scale. The server decides who may order. */
function metres(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const x = (b.lng - a.lng) * RAD * Math.cos(((a.lat + b.lat) / 2) * RAD), y = (b.lat - a.lat) * RAD;
  return Math.round(R * Math.hypot(x, y));
}

export function GeoLockCard({ current, code, canSave, min, max }: { current: Setting; code?: string; canSave: boolean; min: number; max: number }) {
  const { busy, run } = useAction();
  const { say } = useDesk();
  const [spot, setSpot] = useState(`${current.lat}, ${current.lng}`);
  const [radius, setRadius] = useState(String(current.radius));
  const [me, setMe] = useState<{ lat: number; lng: number; accuracy: number }>();
  const [finding, setFinding] = useState(false);

  const [lat, lng, extra] = spot.split(',').map(s => (s.trim() ? Number(s) : NaN));
  const typed = extra === undefined && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : undefined;
  const changed = typed?.lat !== current.lat || typed?.lng !== current.lng || Number(radius) !== current.radius;

  const send = (next: Setting, done: string) => run(() => post('/api/owner/geo-lock', next), `${done} Every phone follows within 15 seconds.`);
  /** The switch leaves unsaved typing alone, so a half-typed location never stops the lock being turned off. */
  const turn = () => {
    if (!current.on && changed) { say('Save the location and distance first, then turn it on.', true); return; }
    void send({ ...current, on: !current.on }, current.on ? 'Location lock is off.' : 'Location lock is on.');
  };
  const save = () => {
    if (!typed) { say('Enter the location as two numbers with a comma between them.', true); return; }
    void send({ on: current.on, ...typed, radius: Number(radius) }, 'Location saved.');
  };
  const locate = () => {
    if (!navigator.geolocation) { say('This browser can’t share its location.', true); return; }
    setFinding(true);
    navigator.geolocation.getCurrentPosition(
      p => { setFinding(false); setMe({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }); },
      () => { setFinding(false); say('Couldn’t get your location. Allow location for this site and try again.', true); },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  };

  return (
    <Card>
      <div className="a-form">
        <div className="a-setting">
          <div><h2>Order only at the cafe</h2><p className="a-note" style={{ marginTop: 4 }}>{current.on ? `Guests must be within ${current.radius} m, or have today’s staff code.` : 'Off: anyone with a table link can order from anywhere.'} Reading the menu and paying always work.</p></div>
          <Switch on={current.on} label="Order only at the cafe" disabled={!canSave || busy} onChange={turn} />
        </div>
        {current.on && code ? <div className="a-notice a-notice--plain a-code"><span>Today’s staff code</span><strong>{code}</strong><span className="a-note">Changes at 5 am.</span></div> : null}
        <div className="a-fields">
          <label className="a-field">Cafe location<input className="a-in" value={spot} disabled={!canSave} autoComplete="off" onChange={e => setSpot(e.target.value)} /><span>Latitude, longitude</span></label>
          <label className="a-field">Distance in metres<input className="a-in" inputMode="numeric" value={radius} disabled={!canSave} onChange={e => setRadius(e.target.value.replace(/\D/g, ''))} /><span>{min} to {max.toLocaleString('en-IN')}</span></label>
        </div>
        {canSave ? (
          <div className="a-row">
            <button className="a-btn a-btn--main" disabled={busy || !changed} onClick={save}>Save location</button>
            <button className="a-btn" disabled={finding} onClick={locate}>{finding ? 'Finding you…' : 'Check where I am'}</button>
          </div>
        ) : null}
        {me ? (
          <Notice>You are {typed ? `${metres(typed, me).toLocaleString('en-IN')} m from the cafe location` : 'located'}, accurate to about {me.accuracy} m.{' '}
            <button className="a-link" onClick={() => { setSpot(`${me.lat.toFixed(6)}, ${me.lng.toFixed(6)}`); setMe(undefined); say('Now press Save location.'); }}>Use this spot as the cafe</button></Notice>
        ) : null}
      </div>
    </Card>
  );
}
