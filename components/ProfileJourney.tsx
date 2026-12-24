'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DayMonth, type DM } from '@/components/DayMonth';
import { InstagramIcon } from '@/components/InstagramIcon';
import { GoogleButton } from '@/components/Guest';
import { loyalty } from '@/config/loyalty';

type Country = { code: string; name: string; dial: string; flag: string };
type View = {
  signedIn: boolean;
  complete?: boolean;
  prefill?: { firstName: string; lastName: string };
  details?: {
    firstName?: string; lastName?: string; birthday?: DM; gender?: 'male' | 'female';
    phone?: { country: string; e164: string; verifiedVia: string };
    instagram?: string;
    offers?: boolean; diet?: string; allergies?: string[]; anniversary?: DM; foundVia?: string; extrasDone?: boolean;
  };
};

const STEPS = ['Name', 'Birthday', 'Phone', 'Follow', 'Extras'];

async function post(body: Record<string, unknown>) {
  const res = await fetch('/api/profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

export function ProfileJourney({ next, countries, diets, allergies, foundVia }: {
  next: string; countries: Country[]; diets: string[]; allergies: string[]; foundVia: string[];
}) {
  const router = useRouter();
  const [view, setView] = useState<View>();
  const [step, setStep] = useState(0);

  useEffect(() => {
    fetch('/api/profile', { cache: 'no-store' }).then(r => r.json()).then((v: View) => {
      setView(v);
      const d = v.details ?? {};
      // Resume where they left off.
      setStep(!d.firstName ? 0 : !d.birthday || !d.gender ? 1 : !d.phone ? 2 : !v.complete ? 3 : 4);
    }).catch(() => setView({ signedIn: false }));
  }, []);

  if (!view) return <div className="pj pj--loading" aria-busy="true" />;
  if (!view.signedIn) {
    return (
      <div className="pj pj--gate">
        <h1 className="pj__head">Sign in first</h1>
        <p className="pj__gate-text">Your profile and loyalty card are saved to your Google account, so they work on any phone.</p>
        <GoogleButton label="Sign in with Google" className="lgate__btn" returnTo={`/profile?next=${encodeURIComponent(next)}`} />
        <Link href="/" className="pj__gate-back">Back to the menu</Link>
      </div>
    );
  }

  const go = (v?: View) => { if (v) setView(v); setStep(s => s + 1); };

  return (
    <div className="pj">
      <ol className="pj__dots" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((s, i) => <li key={s} className={i < step ? 'is-done' : i === step ? 'is-on' : ''}><span>{i < step ? '✓' : i + 1}</span>{s}</li>)}
      </ol>
      {step === 0 ? <NameStep view={view} onDone={go} /> : null}
      {step === 1 ? <BirthdayStep view={view} onDone={go} /> : null}
      {step === 2 ? <PhoneStep view={view} countries={countries} onDone={go} /> : null}
      {step === 3 ? <FollowStep view={view} onDone={go} /> : null}
      {step === 4 ? (
        <ExtrasStep view={view} diets={diets} allergies={allergies} foundVia={foundVia} onDone={() => router.push(next)} />
      ) : null}
    </div>
  );
}

function Err({ text }: { text?: string }) {
  return text ? <p className="pj__err" role="alert">{text}</p> : null;
}

/* 1 ── Name: Google's guess is filled in, but each field must be touched to confirm. */
function NameStep({ view, onDone }: { view: View; onDone: (v: View) => void }) {
  const [first, setFirst] = useState(view.details?.firstName ?? view.prefill?.firstName ?? '');
  const [last, setLast] = useState(view.details?.lastName ?? view.prefill?.lastName ?? '');
  const [ok, setOk] = useState({ first: !!view.details?.firstName, last: !!view.details?.lastName });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const ready = ok.first && ok.last && first.trim() && last.trim();

  async function save() {
    setBusy(true); setError(undefined);
    const { ok: good, data } = await post({ action: 'save', firstName: first, lastName: last });
    setBusy(false);
    if (good) onDone(data); else setError(data.error);
  }

  return (
    <section className="pj__step">
      <h1 className="pj__head">Your real name</h1>
      <p className="pj__sub">Tap each name to check it’s right.</p>
      {(['first', 'last'] as const).map(k => (
        <label key={k} className={`pj__field${ok[k] ? ' is-ok' : ' is-check'}`}>
          <span>{k === 'first' ? 'First name' : 'Last name'} {ok[k] ? '✓' : ''}</span>
          <input
            value={k === 'first' ? first : last}
            onChange={e => (k === 'first' ? setFirst : setLast)(e.target.value)}
            onFocus={() => setOk(o => ({ ...o, [k]: true }))}
            autoComplete={k === 'first' ? 'given-name' : 'family-name'}
            autoCapitalize="words"
            maxLength={40}
          />
        </label>
      ))}
      <Err text={error} />
      <button type="button" className="btn-primary pj__next" disabled={!ready || busy} onClick={save}>
        {ready ? 'Looks right →' : 'Tap both names to confirm'}
      </button>
    </section>
  );
}

/* 2 ── Birthday (no year) and gender. */
function BirthdayStep({ view, onDone }: { view: View; onDone: (v: View) => void }) {
  const [bday, setBday] = useState<DM | undefined>(view.details?.birthday);
  const [gender, setGender] = useState(view.details?.gender);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const ready = !!(bday?.day && bday.month && gender);

  async function save() {
    setBusy(true); setError(undefined);
    const { ok, data } = await post({ action: 'save', birthday: bday, gender });
    setBusy(false);
    if (ok) onDone(data); else setError(data.error);
  }

  return (
    <section className="pj__step">
      <h1 className="pj__head">🎂 Your birthday</h1>
      <p className="pj__sub">No year needed. There’s a treat on the day.</p>
      <DayMonth value={bday} onChange={setBday} label="Birthday" />
      <h2 className="pj__head pj__head--sm">You are</h2>
      <div className="pj__choice">
        {(['male', 'female'] as const).map(g => (
          <button key={g} type="button" aria-pressed={gender === g} onClick={() => setGender(g)}>
            <span aria-hidden="true">{g === 'male' ? '👨' : '👩'}</span>{g === 'male' ? 'Male' : 'Female'}
          </button>
        ))}
      </div>
      <Err text={error} />
      <button type="button" className="btn-primary pj__next" disabled={!ready || busy} onClick={save}>Next →</button>
    </section>
  );
}

/* 3 ── Phone: on WhatsApp = done; otherwise an SMS code. */
function PhoneStep({ view, countries, onDone }: { view: View; countries: Country[]; onDone: (v?: View) => void }) {
  const [country, setCountry] = useState(view.details?.phone?.country ?? 'IN');
  const [number, setNumber] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState<{ to: string; testCode?: string }>();
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  const [done, setDone] = useState<string>();
  const c = countries.find(x => x.code === country)!;

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(w => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function start() {
    setBusy(true); setError(undefined);
    const { ok, data } = await post({ action: 'phone-start', country, number });
    setBusy(false);
    if (!ok) { setError(data.error); if (data.wait) setWait(data.wait); return; }
    if (data.status === 'verified') { setDone(data.via); setTimeout(() => onDone(data.profile), 1200); return; }
    setSent({ to: data.to, testCode: data.testCode }); setCode(''); setWait(30);
  }

  async function verify() {
    setBusy(true); setError(undefined);
    const { ok, data } = await post({ action: 'phone-verify', code });
    setBusy(false);
    if (!ok) { setError(data.error); return; }
    setDone('sms'); setTimeout(() => onDone(data.profile), 1000);
  }

  if (view.details?.phone && !sent && !done) {
    return (
      <section className="pj__step">
        <h1 className="pj__head">📱 Your phone</h1>
        <p className="pj__big">{view.details.phone.e164} ✓</p>
        <button type="button" className="btn-primary pj__next" onClick={() => onDone()}>Next →</button>
      </section>
    );
  }

  if (done) {
    return (
      <section className="pj__step pj__step--done">
        <p className="pj__tick" aria-hidden="true">✓</p>
        <h1 className="pj__head">Number checked</h1>
        <p className="pj__sub">{done === 'whatsapp' ? 'Found on WhatsApp.' : 'Code matched.'}</p>
      </section>
    );
  }

  if (sent) {
    return (
      <section className="pj__step">
        <h1 className="pj__head">Enter the code</h1>
        <p className="pj__sub">We texted a 6-digit code to <b>{sent.to}</b></p>
        {sent.testCode ? <p className="pj__test">Test mode · code <b>{sent.testCode}</b></p> : null}
        <input
          className="pj__code"
          value={code}
          onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="••••••"
          aria-label="Code"
          autoFocus
        />
        <Err text={error} />
        <button type="button" className="btn-primary pj__next" disabled={code.length !== 6 || busy} onClick={verify}>Verify</button>
        <div className="pj__row">
          <button type="button" className="chat__link" onClick={() => setSent(undefined)}>Change number</button>
          <button type="button" className="chat__link" disabled={wait > 0 || busy} onClick={start}>{wait > 0 ? `Resend in ${wait}s` : 'Resend code'}</button>
        </div>
      </section>
    );
  }

  return (
    <section className="pj__step">
      <h1 className="pj__head">📱 Your phone</h1>
      <p className="pj__sub">For your card and birthday treat. We never share it.</p>
      <div className="pj__phone">
        <label className="pj__cc">
          <span className="sr-only">Country code</span>
          <span className="pj__cc-face" aria-hidden="true">{c.flag} {c.dial} ▾</span>
          <select value={country} onChange={e => setCountry(e.target.value)}>
            {countries.map(x => <option key={x.code} value={x.code}>{x.flag} {x.name} ({x.dial})</option>)}
          </select>
        </label>
        <input
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="Phone number"
          aria-label="Phone number"
          value={number}
          onChange={e => setNumber(e.target.value.replace(/[^\d\s-]/g, '').slice(0, 20))}
        />
      </div>
      <Err text={error} />
      <button type="button" className="btn-primary pj__next" disabled={number.replace(/\D/g, '').length < 6 || busy || wait > 0} onClick={start}>
        {busy ? 'Checking…' : wait > 0 ? `Wait ${wait}s` : 'Verify number'}
      </button>
    </section>
  );
}

/* 4 ── Follow @skyparkcafe. Instagram can't tell us, so we ask for their name and take their word. */
function FollowStep({ view, onDone }: { view: View; onDone: (v?: View) => void }) {
  const [handle, setHandle] = useState(view.details?.instagram ?? '');
  const [opened, setOpened] = useState(false);
  const [follows, setFollows] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const ready = !!handle.trim() && follows;

  async function save() {
    setBusy(true); setError(undefined);
    const { ok, data } = await post({ action: 'save', instagram: handle, follows });
    setBusy(false);
    if (ok) onDone(data); else setError(data.error ?? 'Not saved. Please try again.');
  }

  return (
    <section className="pj__step">
      <h1 className="pj__head">Follow us on Instagram</h1>
      <p className="pj__sub">{loyalty.followRequired ? 'Members follow @skyparkcafe. You need an Instagram account to join.' : 'See what’s on at @skyparkcafe.'}</p>
      <a className="pj__follow" href="https://www.instagram.com/skyparkcafe/" target="_blank" rel="noopener noreferrer" onClick={() => setOpened(true)}>
        <InstagramIcon size={24} /> Follow @skyparkcafe
      </a>
      <label className="pj__consent">
        <input type="checkbox" checked={follows} disabled={!opened} onChange={e => setFollows(e.target.checked)} />
        <span><b>I follow @skyparkcafe</b>{opened ? '' : ' (tap the button above first)'}</span>
      </label>
      <label className="pj__field">
        <span>Your Instagram name</span>
        <input value={handle} onChange={e => setHandle(e.target.value)} placeholder="@yourname" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={300} />
      </label>
      <Err text={error} />
      <button type="button" className="btn-primary pj__next" disabled={!ready || busy} onClick={save}>Next →</button>
      {loyalty.followRequired ? null : <button type="button" className="chat__link pj__skip" onClick={() => onDone()}>Skip</button>}
    </section>
  );
}

/* 5 ── Optional extras. */
function ExtrasStep({ view, diets, allergies, foundVia, onDone }: {
  view: View; diets: string[]; allergies: string[]; foundVia: string[]; onDone: () => void;
}) {
  const d = view.details ?? {};
  const [offers, setOffers] = useState(d.offers ?? false);
  const [diet, setDiet] = useState(d.diet);
  const [allergy, setAllergy] = useState<string[]>(d.allergies ?? []);
  const [anniv, setAnniv] = useState<DM | undefined>(d.anniversary);
  const [found, setFound] = useState(d.foundVia);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function save() {
    setBusy(true); setError(undefined);
    const { ok, data } = await post({
      action: 'save',
      extras: { offers, diet, allergies: allergy, anniversary: anniv?.day && anniv.month ? anniv : undefined, foundVia: found },
    });
    setBusy(false);
    if (ok) onDone(); else setError(data.error);
  }

  const chip = (label: string, on: boolean, toggle: () => void) => (
    <button key={label} type="button" aria-pressed={on} onClick={toggle}>{label}</button>
  );

  return (
    <section className="pj__step">
      <p className="pj__done">🎉 Your loyalty card is ready</p>
      <h1 className="pj__head pj__head--sm">A bit more? <span className="pj__opt">Optional</span></h1>

      <label className="pj__consent">
        <input type="checkbox" checked={offers} onChange={e => setOffers(e.target.checked)} />
        <span><b>Send me offers and events</b> by SMS / WhatsApp. Stop any time.</span>
      </label>

      <h2 className="pj__label">🥗 Diet</h2>
      <div className="pj__chips">{diets.map(x => chip(x, diet === x, () => setDiet(diet === x ? undefined : x)))}</div>

      <h2 className="pj__label">⚠️ Allergies</h2>
      <div className="pj__chips">{allergies.map(x => chip(x, allergy.includes(x), () => setAllergy(a => a.includes(x) ? a.filter(y => y !== x) : [...a, x])))}</div>

      <h2 className="pj__label">💍 Wedding anniversary</h2>
      <DayMonth value={anniv} onChange={setAnniv} label="Wedding anniversary" />

      <h2 className="pj__label">👋 How did you find us?</h2>
      <div className="pj__chips">{foundVia.map(x => chip(x, found === x, () => setFound(found === x ? undefined : x)))}</div>

      <Err text={error} />
      <button type="button" className="btn-primary pj__next" disabled={busy} onClick={save}>Save & see my card</button>
      <button type="button" className="chat__link pj__skip" onClick={onDone}>Skip for now</button>
    </section>
  );
}
