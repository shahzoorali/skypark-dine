'use client';

import Link from 'next/link';
import { FoodIcon } from '@/components/FoodIcons';
import { useCallback, useEffect, useState } from 'react';

interface CardView {
  member: boolean;
  code?: string;
  stamps?: number;
  stampsForReward: number;
  rewardsAvailable?: number;
  rewardsRedeemed?: number;
  reward: string;
  terms: string[];
  lastStampAt?: string;
}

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
  const ready = (card.rewardsAvailable ?? 0) > 0;
  return (
    <Link href="/loyalty" className="loyalty-teaser">
      <span className="loyalty-teaser__icon" aria-hidden="true"><FoodIcon name="hotDrink" size={34} /></span>
      <span className="loyalty-teaser__text">
        <strong>
          {!card.member
            ? 'Skypark loyalty card'
            : ready
              ? 'Your reward is ready!'
              : `${card.stamps} of ${card.stampsForReward} stamps`}
        </strong>
        <span>
          {!card.member
            ? `Every ${card.stampsForReward}th visit: ${card.reward.toLowerCase()}`
            : ready
              ? 'Show your card to staff to use it'
              : `${card.stampsForReward - (card.stamps ?? 0)} more visits to your reward`}
        </span>
      </span>
      <span className="loyalty-teaser__go" aria-hidden="true">›</span>
    </Link>
  );
}

/** The full card, on /loyalty. */
export function LoyaltyCard() {
  const { card, setCard } = useCard();
  const [busy, setBusy] = useState(false);
  const [staff, setStaff] = useState(false);
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string }>();

  if (!card) return <div className="lcard lcard--loading" aria-busy="true" />;

  async function act(action: 'join' | 'stamp' | 'redeem') {
    setBusy(true);
    setMessage(undefined);
    try {
      const response = await fetch('/api/loyalty', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, pin }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage({ kind: 'error', text: data.error ?? 'Something went wrong.' });
        return;
      }
      setCard(data);
      if (action === 'stamp') setMessage({ kind: 'ok', text: data.rewardsAvailable > (card?.rewardsAvailable ?? 0) ? 'Stamped — reward unlocked!' : 'Stamp added. Thank you!' });
      if (action === 'redeem') setMessage({ kind: 'ok', text: 'Reward used. Enjoy!' });
      if (action !== 'join') { setPin(''); setStaff(false); }
    } catch {
      setMessage({ kind: 'error', text: 'No connection. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  const total = card.stampsForReward;
  const stamps = card.stamps ?? 0;
  const ready = (card.rewardsAvailable ?? 0) > 0;

  return (
    <>
      <div className={`lcard${ready ? ' lcard--ready' : ''}`}>
        <div className="lcard__top">
          <span className="lcard__brand">SKYPARK</span>
          <span className="lcard__label">Loyalty card</span>
        </div>

        <p className="lcard__status" aria-live="polite">
          {!card.member
            ? `Collect ${total} stamps, get a reward`
            : ready
              ? `Reward ready · ${card.reward}`
              : `${stamps} of ${total} stamps`}
        </p>

        <ol className="lcard__stamps" aria-label={`${stamps} of ${total} stamps collected`}>
          {Array.from({ length: total }, (_, i) => (
            <li key={i} className={i < stamps || ready ? 'is-on' : ''}>
              {i === total - 1 ? <FoodIcon name="gift" size={30} /> : i < stamps || ready ? <FoodIcon name="hotDrink" size={30} /> : <Cup />}
            </li>
          ))}
        </ol>

        <div className="lcard__bottom">
          {card.member ? (
            <>
              <span className="lcard__code">{card.code}</span>
              {card.rewardsRedeemed ? <span>{card.rewardsRedeemed} reward{card.rewardsRedeemed > 1 ? 's' : ''} enjoyed</span> : null}
            </>
          ) : (
            <span>{card.reward}</span>
          )}
        </div>
      </div>

      {!card.member ? (
        <div className="lcard__join">
          <button type="button" className="btn-primary" disabled={busy} onClick={() => act('join')}>
            Get my free card
          </button>
          <p className="dish__note">No app, no sign-up. Your card is saved on this phone, and joining lets us remember what you like here.</p>
        </div>
      ) : (
        <div className="lcard__staff">
          {message ? <p className={`lcard__msg lcard__msg--${message.kind}`} role="status">{message.text}</p> : null}
          {!staff ? (
            <button type="button" className="btn-outline" onClick={() => setStaff(true)}>
              Staff: stamp or redeem
            </button>
          ) : (
            <form className="lcard__pin" onSubmit={event => { event.preventDefault(); act('stamp'); }}>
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
              <div className="consent__actions">
                <button type="submit" className="btn-primary" disabled={busy || !pin}>Add stamp</button>
                <button type="button" className="btn-outline" disabled={busy || !pin || !ready} onClick={() => act('redeem')}>
                  Redeem reward
                </button>
              </div>
              <button type="button" className="chat__link" onClick={() => { setStaff(false); setPin(''); }}>Cancel</button>
            </form>
          )}
        </div>
      )}

      <section className="dish__section">
        <h2 className="dish__h2">How it works</h2>
        <ul className="lcard__terms">
          <li>Every visit, ask our staff to stamp your card when you pay.</li>
          <li>Collect {total} stamps and get {card.reward.charAt(0).toLowerCase() + card.reward.slice(1)}.</li>
          {card.terms.map(term => <li key={term}>{term}</li>)}
        </ul>
      </section>
    </>
  );
}

function Cup({ filled }: { filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M4 8h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" />
      <path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" fill="none" />
      <path d="M8 3.5c0 1 1 1 1 2M12 3.5c0 1 1 1 1 2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function Gift() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
      <rect x="3.5" y="9" width="17" height="11" rx="1.5" />
      <path d="M2.5 9h19M12 9v11M12 9S10.5 4 8 4.5 7 9 12 9zm0 0s1.5-5 4-4.5S17 9 12 9z" />
    </svg>
  );
}
