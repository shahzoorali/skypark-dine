'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface Setting { on: boolean; lat: number; lng: number; radius: number }

const R = 6_371_000, RAD = Math.PI / 180;
/** Metres; close enough at this scale. The server decides who may order. */
function metres(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const x = (b.lng - a.lng) * RAD * Math.cos(((a.lat + b.lat) / 2) * RAD), y = (b.lat - a.lat) * RAD;
  return Math.round(R * Math.hypot(x, y));
}

export function GeoLockSwitch({ current, code, canSave, min, max }: { current: Setting; code?: string; canSave: boolean; min: number; max: number }) {
  const router = useRouter();
  const [spot, setSpot] = useState(`${current.lat}, ${current.lng}`);
  const [radius, setRadius] = useState(String(current.radius));
  const [me, setMe] = useState<{ lat: number; lng: number; accuracy: number }>();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const [lat, lng, extra] = spot.split(',').map(s => (s.trim() ? Number(s) : NaN));
  const typed = extra === undefined && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : undefined;
  const changed = typed?.lat !== current.lat || typed?.lng !== current.lng || Number(radius) !== current.radius;

  /** The switch leaves unsaved typing alone, so a half-typed location never stops the lock being turned off. */
  const turn = () => {
    if (!current.on && changed) { setMsg('Save the location and distance first, then turn it on.'); return; }
    void send({ ...current, on: !current.on });
  };
  const save = () => {
    if (!typed) { setMsg('Enter the location as two numbers with a comma between them.'); return; }
    void send({ on: current.on, ...typed, radius: Number(radius) });
  };

  const send = async (next: Setting) => {
    setBusy(true); setMsg('');
    try {
      const r = await fetch('/api/owner/geo-lock', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error ?? 'Something went wrong.');
      setMsg(data.changed ? `Saved: ${data.changed}. Every server follows within about 15 seconds.` : 'Nothing changed.');
      router.refresh();
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  };

  const locate = () => {
    setMsg('Finding you…');
    if (!navigator.geolocation) { setMsg('This browser can’t share its location.'); return; }
    navigator.geolocation.getCurrentPosition(
      p => { setMe({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }); setMsg(''); },
      () => setMsg('Could not get your location. Allow location for this site and try again.'),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  };

  return (
    <section className="owner__card">
      <h2 className="owner__h2">Location lock: <span className={`owner__mode owner__mode--${current.on ? 'live' : 'off'}`}>{current.on ? 'On' : 'Off'}</span></h2>
      <p className="owner__fine">
        {current.on
          ? `Guests can order only within ${current.radius} m of the cafe, or with today’s staff code. Browsing the menu and paying a bill always work.`
          : 'Anyone with a table link can order, from anywhere.'}
      </p>
      {current.on && code ? <p className="owner__geocode">Today’s staff code <strong>{code}</strong><span>For guests whose phone can’t show it’s here. Changes at 5 am.</span></p> : null}
      {canSave ? (
        <>
          <div className="ochat__row">
            <button className="owner__btn owner__btn--ok" disabled={busy} onClick={turn}>{current.on ? 'Turn off' : 'Turn on'}</button>
          </div>
          <label className="owner__fine owner__geofield">Cafe location (latitude, longitude)
            <input className="oguest__input" value={spot} onChange={e => setSpot(e.target.value)} autoComplete="off" />
          </label>
          <label className="owner__fine owner__geofield">Distance allowed, in metres ({min} to {max})
            <input className="oguest__input oguest__input--short" inputMode="numeric" value={radius} onChange={e => setRadius(e.target.value.replace(/\D/g, ''))} />
          </label>
          <div className="ochat__row">
            <button className="owner__btn owner__btn--ok" disabled={busy || !changed} onClick={save}>Save location and distance</button>
            <button className="owner__btn" onClick={locate}>Check where I am</button>
          </div>
          {me ? (
            <div className="owner__fine">
              You are {typed ? `${metres(typed, me)} m from the cafe location` : 'located'}. Your phone is accurate to about {me.accuracy} m.{' '}
              <button className="chat__link" onClick={() => { setSpot(`${me.lat.toFixed(6)}, ${me.lng.toFixed(6)}`); setMe(undefined); setMsg('Now tap “Save location and distance”.'); }}>Use this spot as the cafe</button>
            </div>
          ) : null}
        </>
      ) : <p className="owner__fine">Only owners can change this.</p>}
      {msg ? <p className="owner__fine" role="status">{msg}</p> : null}
    </section>
  );
}
