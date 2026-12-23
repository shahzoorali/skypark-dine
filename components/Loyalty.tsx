'use client';

import Link from 'next/link';
import { DayMonth, type DM } from '@/components/DayMonth';
import { CardDesigns } from '@/components/CardDesigns';
import { usePhoto } from '@/components/cardPhoto';
import { loadPhoto, PhotoCropper } from '@/components/PhotoCropper';
import { Wordmark } from '@/components/Wordmark';
import { FoodIcon } from '@/components/FoodIcons';
import { GoogleButton } from '@/components/Guest';
import { cardDesign, DEFAULT_DESIGN, type CardDesign } from '@/lib/cardDesigns';
import { cleanSocial, socials, type SocialKey } from '@/lib/socials';
import { claimDone, claimDue } from '@/lib/visit';
import { useCallback, useEffect, useId, useRef, useState } from 'react';

interface CardView {
  member: boolean;
  /** Loyalty needs a Google account; signed-out guests only see the offer. */
  signedIn?: boolean;
  /** Signed in, but the profile journey isn't finished. */
  needsProfile?: boolean;
  /** Demo build: guests can add pretend bills to try the card. */
  demo?: boolean;
  code?: string;
  cupValue: number;
  cups: number;
  reward: string;
  rewardAmount: number;
  terms: string[];
  /** Rupees toward the current card. */
  spend?: number;
  totalSpend?: number;
  giftsToOpen?: number;
  cardsCompleted?: number;
  personal?: Personal;
  design?: CardDesign;
  rewardsAvailable?: number;
  rewardsRedeemed?: number;
}

interface Personal { name?: string; birthday?: DM; instagram?: string; x?: string; linkedin?: string }

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

function useCard() {
  const [card, setCard] = useState<CardView>();
  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/loyalty', { cache: 'no-store' });
      setCard(await response.json());
    } catch {}
  }, []);
  useEffect(() => {
    // Fetching on mount is the point of this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, [refresh]);
  return { card, setCard, refresh };
}

/** Compact strip on the home screen. */
export function LoyaltyTeaser() {
  const { card } = useCard();
  if (!card) return null;
  const target = card.cupValue * card.cups;
  const gifts = card.giftsToOpen ?? 0;
  const rewards = card.rewardsAvailable ?? 0;
  const left = target - (card.spend ?? 0);
  return (
    <Link href="/loyalty" className="loyalty-teaser">
      <span className="loyalty-teaser__icon" aria-hidden="true"><FoodIcon name={gifts ? 'gift' : 'hotDrink'} size={34} /></span>
      <span className="loyalty-teaser__text">
        <strong>
          {!card.member
            ? `${inr(card.rewardAmount)} gift · ${card.cups} cups`
            : gifts
              ? 'A gift is waiting — scratch it!'
              : rewards
                ? `${card.reward} ready`
                : `${inr(card.spend ?? 0)} of ${inr(target)}`}
        </strong>
        <span>
          {!card.member
            ? (!card.signedIn ? '🔒 Sign in to start collecting' : card.needsProfile ? 'Finish your profile to get it' : 'Tap to get your free card')
            : gifts
              ? 'Open your loyalty card to reveal it'
              : rewards
                ? 'Show your card to staff to use it'
                : `${inr(left)} more to your gift`}
        </span>
      </span>
      <span className="loyalty-teaser__go" aria-hidden="true">›</span>
    </Link>
  );
}

/** On the thank-you page: the bill just paid can still go on a card. */
export function JoinAfterPaying({ paid }: { paid: number }) {
  const { card } = useCard();
  const [due, setDue] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- read from the phone's storage once the page is up
  useEffect(() => { setDue(Boolean(claimDue())); }, []);
  if (!card || card.member || !due) return null;
  return (
    <section className="joinafter" aria-label="Loyalty card">
      <p><FoodIcon name="hotDrink" size={30} /><span><strong>Add this {inr(paid)} to a loyalty card</strong>{card.cups} cups = {inr(card.rewardAmount)} gift. Free, today only.</span></p>
      {!card.signedIn
        ? <GoogleButton label="Sign in and add it" className="lgate__btn" returnTo="/profile?next=/loyalty" />
        : <Link href={card.needsProfile ? '/profile?next=/loyalty' : '/loyalty'} className="btn-primary lgate__btn">{card.needsProfile ? 'Finish my profile · 1 min' : 'Get my free card'}</Link>}
    </section>
  );
}

/** The full card, on /loyalty. */
export function LoyaltyCard() {
  const { card, setCard } = useCard();
  const [busy, setBusy] = useState(false);
  const [staff, setStaff] = useState(false);
  const [scratching, setScratching] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string }>();

  // Paid first, signed in after: put that bill on the card.
  const member = card?.member;
  useEffect(() => {
    const claim = member ? claimDue() : undefined;
    if (!claim) return;
    let gone = false;
    fetch('/api/loyalty', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'claim', claim }) })
      .then(r => (r.ok ? r.json() : null))
      .then((data: { added: number; card: CardView } | null) => {
        if (!data?.added) return;
        claimDone();
        if (gone) return;
        setCard(data.card);
        setMessage({ kind: 'ok', text: `${inr(data.added)} from your bill is on your card.` });
      })
      .catch(() => { /* tried again next time */ });
    return () => { gone = true; };
  }, [member, setCard]);

  // The card changes at once; saves go one after another so the last tap wins.
  const [picked, setPicked] = useState<CardDesign>();
  const saves = useRef<Promise<unknown>>(Promise.resolve());
  const taps = useRef(0);
  function chooseDesign(design: CardDesign) {
    const tap = ++taps.current;
    setPicked(design);
    setMessage(undefined);
    saves.current = saves.current.then(async () => {
      const response = await fetch('/api/loyalty', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'design', design }) });
      if (!response.ok) throw new Error('not saved');
      setCard(c => (c ? { ...c, design } : c));
    }).catch(() => {
      if (tap !== taps.current) return;
      setPicked(undefined); // back to the last one saved
      setMessage({ kind: 'error', text: 'Your design wasn’t saved. Please try again.' });
    });
  }

  if (!card) return <div className="lcard lcard--loading" aria-busy="true" />;

  async function act(action: 'join' | 'scratch' | 'redeem' | 'demo-spend' | 'personal', extra?: Record<string, unknown>): Promise<boolean> {
    setBusy(true);
    setMessage(undefined);
    try {
      const response = await fetch('/api/loyalty', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, pin, ...extra }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage({ kind: 'error', text: data.error ?? 'Something went wrong.' });
        return false;
      }
      setCard(data);
      if (action === 'redeem') { setMessage({ kind: 'ok', text: 'Reward used. Enjoy!' }); setPin(''); setStaff(false); }
      return true;
    } catch {
      setMessage({ kind: 'error', text: 'No connection. Please try again.' });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const { cups, cupValue } = card;
  const target = cups * cupValue;
  const spend = card.spend ?? 0;
  const gifts = card.giftsToOpen ?? 0;
  const rewards = card.rewardsAvailable ?? 0;
  const full = gifts > 0;
  const look = cardDesign(card.member ? picked ?? card.design : DEFAULT_DESIGN);
  const art = look.key === DEFAULT_DESIGN ? '' : ' lcard--art';

  return (
    <>
      <div className={`lflip${flipped ? ' is-flipped' : ''}`}>
      <div className="lflip__inner">
      <div className={`lcard lflip__face${art}${full ? ' lcard--ready' : ''}${card.signedIn === false ? ' lcard--locked' : ''}`} data-design={look.key} inert={flipped || undefined}>
        <div className="lcard__top">
          <Wordmark height={30} tone={look.wordmark} className="lcard__brand" />
          <span className="lcard__label">{card.member ? `Card #${(card.cardsCompleted ?? 0) + (gifts > 0 ? 0 : 1)}` : 'Loyalty card'}</span>
        </div>

        <p className="lcard__status" aria-live="polite">
          {!card.member
            ? `${inr(cupValue)} = 1 cup · ${cups} cups = 🎁`
            : full
              ? `Gift unlocked! Tap it to scratch${gifts > 1 ? ` (${gifts} waiting)` : ''}.`
              : `${inr(spend)} of ${inr(target)} · ${inr(target - spend)} to your gift`}
        </p>

        <ol className="lcard__cups" aria-label={`${inr(full ? target : spend)} of ${inr(target)} spent`}>
          {Array.from({ length: cups }, (_, i) => {
            const level = full ? 1 : Math.min(1, Math.max(0, (spend - i * cupValue) / cupValue));
            return (
              <li key={i} className={level >= 1 ? 'is-on' : level > 0 ? 'is-filling' : ''}>
                <FillCup level={level} />
                <span className="lcard__cup-label">{inr((i + 1) * cupValue / 1000)}k</span>
              </li>
            );
          })}
          <li className={`lcard__gift${full ? ' is-ready' : ''}`}>
            <button
              type="button"
              disabled={!full || !card.member}
              onClick={() => setScratching(true)}
              aria-label={full ? 'Open your gift' : `Gift unlocks at ${inr(target)}`}
            >
              <FoodIcon name="gift" size={30} />
              {gifts > 1 ? <span className="lcard__gift-badge">{gifts}</span> : null}
            </button>
          </li>
        </ol>

        {card.signedIn === false ? <span className="lcard__lock" aria-hidden="true">🔒</span> : null}
        <div className="lcard__bottom">
          {card.member ? (
            <>
              <span className="lcard__code">{card.code}</span>
              <span className="lback__actions">
                <button type="button" className="lcard__flip" onClick={() => setEditing(true)}>Edit</button>
                <button type="button" className="lcard__flip" onClick={() => setFlipped(true)}>{card.personal?.name ? card.personal.name.split(' ')[0] : 'My card'} ↻</button>
              </span>
            </>
          ) : (
            <span>Scratch card: {card.reward}</span>
          )}
        </div>
      </div>
      {card.member ? (
        <CardBack
          code={card.code ?? ''}
          personal={card.personal ?? {}}
          look={look}
          shown={flipped}
          onFlip={() => { setFlipped(false); setEditing(false); }}
          onEdit={() => setEditing(true)}
        />
      ) : null}
      </div>
      </div>

      {card.member ? <CardDesigns value={look.key} onChange={chooseDesign} /> : null}

      {card.member && editing ? (
        <PersonalEditor
          personal={card.personal ?? {}}
          busy={busy}
          error={message?.kind === 'error' ? message.text : undefined}
          onCancel={() => setEditing(false)}
          onSave={async personal => { if (await act('personal', { personal })) setEditing(false); }}
        />
      ) : null}

      {card.member ? (
        <dl className="lstats">
          <div>
            <dt>Cards completed</dt>
            <dd>
              <span className="lstats__stack" aria-hidden="true" style={{ width: 20 + Math.max(0, Math.min(card.cardsCompleted ?? 0, 5) - 1) * 6 }}>
                {Array.from({ length: Math.min(card.cardsCompleted ?? 0, 5) }, (_, i) => <i key={i} style={{ transform: `translateX(${i * 6}px) rotate(${i * 4 - 6}deg)` }} />)}
              </span>
              {card.cardsCompleted ?? 0}
            </dd>
          </div>
          <div><dt>Gifts to open</dt><dd>{gifts}</dd></div>
          <div><dt>Rewards used</dt><dd>{card.rewardsRedeemed ?? 0}</dd></div>
        </dl>
      ) : null}

      {rewards > 0 ? (
        <ul className="lcard__rewards">
          {Array.from({ length: rewards }, (_, i) => (
            <li key={i} className="voucher">
              <span className="voucher__amount">{inr(card.rewardAmount)}</span>
              <span className="voucher__text">off your bill · no expiry<br />Show this to our staff</span>
            </li>
          ))}
        </ul>
      ) : null}

      {!card.member ? (
        card.signedIn === false ? (
          <div className="lgate">
            <p className="lgate__head">Sign in to unlock</p>
            <ol className="lgate__steps" aria-label="How it works">
              <li><span aria-hidden="true">👤</span><b>Sign in</b></li>
              <li><span aria-hidden="true">☕</span><b>{inr(cupValue)} = 1 cup</b></li>
              <li><span aria-hidden="true">🎁</span><b>{cups} cups = {inr(card.rewardAmount)}</b></li>
            </ol>
            <GoogleButton label="Sign in to get my card" className="lgate__btn" returnTo="/profile?next=/loyalty" />
            <p className="lgate__fine">Cups and gifts need an account. Free.</p>
          </div>
        ) : card.needsProfile ? (
          <div className="lgate">
            <p className="lgate__head">Almost there</p>
            <ol className="lgate__steps" aria-label="Your profile">
              <li><span aria-hidden="true">✍️</span><b>Name</b></li>
              <li><span aria-hidden="true">🎂</span><b>Birthday</b></li>
              <li><span aria-hidden="true">📱</span><b>Phone</b></li>
            </ol>
            <Link href="/profile?next=/loyalty" className="btn-primary lgate__btn">Finish my profile · 1 min</Link>
          </div>
        ) : (
          <div className="lcard__join">
            {message ? <p className={`lcard__msg lcard__msg--${message.kind}`} role="status">{message.text}</p> : null}
            <button type="button" className="btn-primary lgate__btn" disabled={busy} onClick={() => act('join')}>
              Get my free card
            </button>
          </div>
        )
      ) : (
        <div className="lcard__staff">
          {message && !editing ? <p className={`lcard__msg lcard__msg--${message.kind}`} role="status">{message.text}</p> : null}
          {rewards > 0 && !staff ? (
            <button type="button" className="btn-outline" onClick={() => setStaff(true)}>
              Staff: redeem reward
            </button>
          ) : null}
          {staff ? (
            <form className="lcard__pin" onSubmit={event => { event.preventDefault(); act('redeem'); }}>
              <label className="field">
                <span>Hand the phone to our staff · Staff PIN</span>
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  value={pin}
                  onChange={event => setPin(event.target.value)}
                  maxLength={12}
                  autoFocus
                />
              </label>
              <button type="submit" className="btn-primary" disabled={busy || !pin}>Redeem {inr(card.rewardAmount)} off</button>
              <button type="button" className="chat__link" onClick={() => { setStaff(false); setPin(''); }}>Cancel</button>
            </form>
          ) : null}
        </div>
      )}

      {card.member && card.demo ? <DemoBills busy={busy} onAdd={amount => act('demo-spend', { amount })} /> : null}

      {scratching ? (
        <ScratchCard
          amount={card.rewardAmount}
          onReveal={() => act('scratch')}
          onClose={() => setScratching(false)}
        />
      ) : null}

      <section className="dish__section">
        <h2 className="dish__h2">How it works</h2>
        <ul className="lcard__terms">
          <li>Fill all {cups} cups ({inr(target)}) to unlock a gift, then scratch it to reveal {card.reward.toLowerCase()}.</li>
          {card.terms.map(term => <li key={term}>{term}</li>)}
        </ul>
      </section>
    </>
  );
}

/* ── Back of the card: personal details ── */

function birthdayText({ day, month }: DM) {
  // 2000 is a leap year, so 29 February works.
  return new Date(2000, month - 1, day).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' });
}

function initials(name?: string) {
  return (name ?? '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('') || '☕';
}

const SOCIALS = [
  { key: 'instagram', path: 'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zm5 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm5.5-1.5h.01' },
  { key: 'x', path: 'M4 4l16 16M20 4L4 20' },
  { key: 'linkedin', path: 'M4 9h4v11H4zM6 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM10 9h4v1.6c.6-1 1.9-1.8 3.4-1.8 3 0 3.6 2 3.6 4.6V20h-4v-5.6c0-1.3 0-3-1.8-3s-2.2 1.4-2.2 2.9V20h-4z' },
] as const;

function CardBack({ code, personal, look, shown, onFlip, onEdit }: { code: string; personal: Personal; look: ReturnType<typeof cardDesign>; shown: boolean; onFlip: () => void; onEdit: () => void }) {
  const [photo] = usePhoto();
  const shownSocials = SOCIALS.filter(s => personal[s.key]);
  const empty = !personal.name && !personal.birthday && shownSocials.length === 0 && !photo;
  return (
    <div className={`lcard lcard--back lflip__face lflip__back${look.key === DEFAULT_DESIGN ? '' : ' lcard--art'}`} data-design={look.key} inert={!shown || undefined} aria-hidden={!shown || undefined}>
      <div className="lcard__top">
        <Wordmark height={30} tone={look.wordmark} className="lcard__brand" />
        <span className="lcard__label">Member</span>
      </div>
      <div className="lback__who">
        <span className="lback__photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo ? <img src={photo} alt="" /> : <span>{initials(personal.name)}</span>}
        </span>
        <span className="lback__id">
          <span className="lback__name">{personal.name || (empty ? 'Make it yours' : 'Skypark member')}</span>
          {personal.birthday ? <span className="lback__bday">🎂 {birthdayText(personal.birthday)}</span> : empty ? <span className="lback__bday">Add a photo, birthday and socials</span> : null}
          {shownSocials.length ? (
            <span className="lback__socials">
              {shownSocials.map(s => (
                <a key={s.key} href={socials[s.key].url(personal[s.key]!)} target="_blank" rel="noopener noreferrer" aria-label={`${socials[s.key].label}: ${personal[s.key]}`}>
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={s.path} /></svg>
                </a>
              ))}
            </span>
          ) : null}
        </span>
      </div>
      <div className="lcard__bottom">
        <span className="lcard__code">{code}</span>
        <span className="lback__actions">
          <button type="button" className="lcard__flip" onClick={onEdit}>Edit</button>
          <button type="button" className="lcard__flip" onClick={onFlip}>↻ Flip</button>
        </span>
      </div>
    </div>
  );
}

function PersonalEditor({ personal, busy, error, onSave, onCancel }: { personal: Personal; busy: boolean; error?: string; onSave: (p: Personal) => void; onCancel: () => void }) {
  const [photo, setPhoto] = usePhoto();
  const [form, setForm] = useState<Personal>(personal);
  const [photoError, setPhotoError] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  // The form opens under the card, which may be at the bottom of the screen.
  useEffect(() => { formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, []);
  const [picked, setPicked] = useState<HTMLCanvasElement | null>(null);
  const field = (key: 'name') => ({
    value: form[key] ?? '',
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [key]: e.target.value })),
  });
  return (
    <>
    <form ref={formRef} className="lcard__pin ledit" onSubmit={e => { e.preventDefault(); onSave(form); }}>
      <div className="ledit__photo">
        <span className="lback__photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo ? <img src={photo} alt="Your photo" /> : <span>{initials(form.name)}</span>}
        </span>
        <label className="btn-outline ledit__pick">
          {photo ? 'Change photo' : 'Add photo'}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={async e => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              try { setPicked(await loadPhoto(file)); setPhotoError(''); } catch { setPhotoError('Could not read that picture.'); }
            }}
          />
        </label>
        {photo ? <button type="button" className="chat__link" onClick={() => setPhoto(null)}>Remove</button> : null}
      </div>
      {photoError ? <p className="lcard__msg lcard__msg--error">{photoError}</p> : null}
      <p className="dish__note">Your photo stays on this phone only.</p>
      <label className="field"><span>Name</span><input maxLength={40} autoComplete="name" {...field('name')} /></label>
      <div className="field"><span>Birthday</span><DayMonth label="Birthday" value={form.birthday} onChange={birthday => setForm(f => ({ ...f, birthday }))} /></div>
      {SOCIALS.map(s => (
        <SocialField key={s.key} social={s.key} value={form[s.key] ?? ''} onChange={v => setForm(f => ({ ...f, [s.key]: v }))} />
      ))}
      {error ? <p className="lcard__msg lcard__msg--error" role="status">{error}</p> : null}
      <div className="consent__actions">
        <button type="submit" className="btn-primary" disabled={busy}>Save</button>
        <button type="button" className="btn-outline" onClick={onCancel}>Cancel</button>
      </div>
    </form>
    {picked ? <PhotoCropper photo={picked} onDone={url => { setPhoto(url); setPicked(null); }} onCancel={() => setPicked(null)} /> : null}
    </>
  );
}

/** Where "Open" sends a guest to find their own profile. */
const OPEN_AT: Record<SocialKey, string> = {
  instagram: 'https://www.instagram.com/',
  x: 'https://x.com/home',
  linkedin: 'https://www.linkedin.com/in/me/',
};

/** One social profile: type a name, or copy the profile link in the app and tap Paste. */
function SocialField({ social, value, onChange }: { social: SocialKey; value: string; onChange: (v: string) => void }) {
  const id = useId();
  const [note, setNote] = useState('');
  const { label, url } = socials[social];
  const { handle } = cleanSocial(social, value);

  /** Shortens a link to the profile name; keeps the text if it isn't a profile. */
  function accept(text: string) {
    const result = cleanSocial(social, text);
    setNote(result.error ?? '');
    if (result.handle !== undefined) onChange(result.handle);
  }

  async function paste() {
    let text = '';
    try { text = await navigator.clipboard.readText(); } catch {
      setNote('Your browser blocked Paste. Press and hold the box, then choose Paste.');
      return;
    }
    if (!text.trim()) setNote(`Nothing copied yet. Copy your profile link in ${label} first.`);
    else accept(text);
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="social">
        <input
          id={id}
          placeholder={social === 'linkedin' ? 'Paste your profile link' : '@name or profile link'}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="off"
          value={value}
          onChange={e => { onChange(e.target.value); setNote(''); }}
          onBlur={e => accept(e.target.value)}
          aria-describedby={`${id}-help`}
        />
        <button type="button" className="btn-outline social__paste" onClick={paste} aria-label={`Paste ${label} link`}>Paste</button>
      </div>
      <div id={`${id}-help`} className="social__help">
        {note ? <p className="social__note" role="status">{note}</p> : null}
        {handle ? (
          <a href={url(handle)} target="_blank" rel="noopener noreferrer">Check it’s you: {social === 'linkedin' ? handle : `@${handle}`} ↗</a>
        ) : (
          <><a href={OPEN_AT[social]} target="_blank" rel="noopener noreferrer">Open {label} ↗</a><span>Copy your profile link, then tap Paste.</span></>
        )}
      </div>
    </div>
  );
}

/** DEMO ONLY: add pretend bill amounts to watch the cups fill. */
function DemoBills({ busy, onAdd }: { busy: boolean; onAdd: (amount: number) => Promise<boolean> }) {
  const [amount, setAmount] = useState('');
  return (
    <section className="demo-bills" aria-labelledby="demo-bills-title">
      <p id="demo-bills-title" className="demo-bills__title"><span>Demo</span> Try it: add a bill</p>
      <div className="demo-bills__chips">
        {[450, 1000, 2500, 5000].map(n => (
          <button key={n} type="button" className="chip" disabled={busy} onClick={() => onAdd(n)}>+ ₹{n.toLocaleString('en-IN')}</button>
        ))}
      </div>
      <form className="demo-bills__form" onSubmit={async e => { e.preventDefault(); if (await onAdd(Number(amount))) setAmount(''); }}>
        <label className="sr-only" htmlFor="demo-bill">Bill amount in rupees</label>
        <input id="demo-bill" type="number" inputMode="decimal" min={1} max={50000} placeholder="Bill amount, ₹" value={amount} onChange={e => setAmount(e.target.value)} />
        <button type="submit" className="btn-primary" disabled={busy || !(Number(amount) > 0)}>Add bill</button>
      </form>
      <p className="demo-bills__note">For testing only: real cards fill from bills paid in the app.</p>
    </section>
  );
}

/** A coffee cup whose coffee rises with `level` (0–1). */
function FillCup({ level }: { level: number }) {
  const id = useId();
  // Inside of the cup body runs from y=8 (rim) to y=18 (base).
  const top = 18 - 10 * level;
  return (
    <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <defs>
        <clipPath id={id}>
          <path d="M4 8h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" />
        </clipPath>
      </defs>
      <rect x="3" y={top} width="14" height={18 - top + 1} clipPath={`url(#${id})`} fill="currentColor" stroke="none" className="cup__coffee" />
      <path d="M4 8h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" />
      <path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" />
      {level >= 1 ? <path d="M8 3.5c0 1 1 1 1 2M12 3.5c0 1 1 1 1 2" strokeLinecap="round" /> : null}
      <path d="M3 20.5h14" strokeLinecap="round" />
    </svg>
  );
}

/** Scratch-off card: rub away the foil to reveal the reward. */
function ScratchCard({ amount, onReveal, onClose }: { amount: number; onReveal: () => Promise<boolean>; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<'idle' | 'saving' | 'revealed' | 'error'>('idle');
  const drawing = useRef(false);
  const moves = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = window.devicePixelRatio || 1;
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.scale(ratio, ratio);
    const foil = ctx.createLinearGradient(0, 0, width, height);
    foil.addColorStop(0, '#d4a847');
    foil.addColorStop(0.5, '#f3d98b');
    foil.addColorStop(1, '#b8892f');
    ctx.fillStyle = foil;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(45,45,45,.75)';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SCRATCH HERE', width / 2, height / 2 + 6);
  }, []);

  async function reveal() {
    if (state !== 'idle') return;
    setState('saving');
    // Reveal only once the server has recorded it.
    if (await onReveal()) {
      const canvas = canvasRef.current;
      if (canvas) canvas.style.opacity = '0';
      setState('revealed');
    } else {
      setState('error');
    }
  }

  function scratch(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current || state !== 'idle') return;
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d')!;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(event.clientX - rect.left, event.clientY - rect.top, 22, 0, Math.PI * 2);
    ctx.fill();
    if (++moves.current % 8 === 0 && clearedShare(canvas) > 0.5) reveal();
  }

  return (
    <div className="scratch" role="dialog" aria-modal="true" aria-label="Scratch card">
      <div className="scratch__sheet">
        <p className="scratch__title">{state === 'revealed' ? 'You won!' : <>Your <Wordmark tone="cream" height={26} /> gift</>}</p>
        <div className="scratch__card">
          <div className="scratch__prize">
            {state === 'error' ? (
              <span>Something went wrong.<br />Your gift is still safe — try again.</span>
            ) : (
              <>
                <span className="scratch__amount">₹{amount.toLocaleString('en-IN')}</span>
                <span>off your bill</span>
              </>
            )}
          </div>
          <canvas
            ref={canvasRef}
            className="scratch__foil"
            onPointerDown={e => { drawing.current = true; e.currentTarget.setPointerCapture(e.pointerId); scratch(e); }}
            onPointerMove={scratch}
            onPointerUp={() => { drawing.current = false; }}
            onPointerCancel={() => { drawing.current = false; }}
          />
        </div>
        <p className="scratch__hint" aria-live="polite">
          {state === 'revealed'
            ? 'Added to your card. It never expires — show it to our staff when you pay.'
            : state === 'error'
              ? 'We could not open your gift. Close and try again.'
              : 'Rub the gold foil with your finger.'}
        </p>
        {state === 'idle' ? (
          <button type="button" className="chat__link" onClick={reveal}>Reveal without scratching</button>
        ) : null}
        <button type="button" className="btn-primary" onClick={onClose} disabled={state === 'saving'}>
          {state === 'revealed' ? 'Done' : 'Close'}
        </button>
      </div>
    </div>
  );
}

/** Share of the foil already scratched away (sampled). */
function clearedShare(canvas: HTMLCanvasElement): number {
  const { width, height } = canvas;
  const data = canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
  let clear = 0;
  let total = 0;
  for (let i = 3; i < data.length; i += 4 * 32) {
    total++;
    if (data[i] === 0) clear++;
  }
  return total ? clear / total : 0;
}
