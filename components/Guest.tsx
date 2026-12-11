'use client';

import Link from 'next/link';
import { FoodIcon } from '@/components/FoodIcons';
import { addLinesToCart } from '@/components/Ordering';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';

type Consent = 'yes' | 'no' | 'unset';

interface RecCard {
  id: string;
  name: string;
  slug: string;
  price: number;
  diet: 'veg' | 'nonveg' | 'egg' | 'unknown';
  inStock: boolean;
}

interface LastTimeItem {
  id: string;
  slug: string;
  name: string;
  quantity: number;
  price: number;
  diet: string;
  available: boolean;
  rating?: 1 | -1;
}

interface GuestState {
  consent: Consent | 'loading';
  returning: boolean;
  favourites: string[];
  ratings: Record<string, 1 | -1>;
  toRate: { slug: string; name: string }[];
  lastTime?: { at: string; items: LastTimeItem[] };
  recommendations?: { favourites: RecCard[]; usual: RecCard[]; tryNew: RecCard[] };
}

interface GuestApi extends GuestState {
  answerConsent: (answer: 'yes' | 'no') => Promise<void>;
  track: (event: 'view' | 'ask', dishSlug: string) => void;
  toggleFavourite: (dishSlug: string) => Promise<void>;
  rate: (dishSlug: string, value: 1 | -1) => Promise<void>;
  reload: () => Promise<void>;
  forget: () => Promise<void>;
}

const GuestContext = createContext<GuestApi | null>(null);

export function useGuest(): GuestApi {
  const api = useContext(GuestContext);
  if (!api) throw new Error('useGuest needs <GuestProvider>');
  return api;
}

export function GuestProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GuestState>({ consent: 'loading', returning: false, favourites: [], ratings: {}, toRate: [] });

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/guest', { cache: 'no-store' });
      const data = await response.json();
      setState({
        consent: data.consent,
        returning: Boolean(data.returning),
        favourites: data.favourites ?? [],
        ratings: data.ratings ?? {},
        toRate: data.toRate ?? [],
        lastTime: data.lastTime,
        recommendations: data.recommendations,
      });
    } catch {
      setState(previous => ({ ...previous, consent: 'unset' }));
    }
  }, []);

  useEffect(() => {
    // Fetching on mount is the point of this effect (profile lives server-side).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const post = (body: object) =>
    fetch('/api/guest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true });

  const api: GuestApi = {
    ...state,
    async answerConsent(answer) {
      await post({ consent: answer });
      await load();
    },
    track(event, dishSlug) {
      if (state.consent === 'yes') post({ event, dishSlug }).catch(() => {});
    },
    async toggleFavourite(dishSlug) {
      if (state.consent !== 'yes') return;
      const on = !state.favourites.includes(dishSlug);
      setState(previous => ({
        ...previous,
        favourites: on ? [...previous.favourites, dishSlug] : previous.favourites.filter(s => s !== dishSlug),
      }));
      await post({ event: on ? 'favourite' : 'unfavourite', dishSlug }).catch(() => {});
    },
    async rate(dishSlug, value) {
      if (state.consent !== 'yes') return;
      const same = state.ratings[dishSlug] === value;
      setState(previous => {
        const ratings = { ...previous.ratings };
        if (same) delete ratings[dishSlug];
        else ratings[dishSlug] = value;
        return { ...previous, ratings };
      });
      await post({ event: same ? 'unrate' : value === 1 ? 'like' : 'dislike', dishSlug }).catch(() => {});
    },
    reload: load,
    async forget() {
      await fetch('/api/guest', { method: 'DELETE' });
      await post({ consent: 'no' });
      await load();
    },
  };

  return <GuestContext.Provider value={api}>{children}</GuestContext.Provider>;
}

/** Small notice at the top of the menu until the guest answers. */
export function ConsentNotice() {
  const guest = useGuest();
  if (guest.consent !== 'unset') return null;
  return (
    <aside className="consent" aria-label="Personalisation">
      <p>
        Want suggestions that fit your taste? We can remember the dishes you look at and like on this phone.
        No name or number needed, and you can turn it off any time.
      </p>
      <div className="consent__actions">
        <button type="button" className="btn-primary" onClick={() => guest.answerConsent('yes')}>Yes, personalise</button>
        <button type="button" className="btn-outline" onClick={() => guest.answerConsent('no')}>No thanks</button>
      </div>
    </aside>
  );
}

/** Records a dish-page view once consent is known. */
export function TrackView({ dishSlug }: { dishSlug: string }) {
  const { consent, track } = useGuest();
  useEffect(() => {
    if (consent === 'yes') track('view', dishSlug);
    // Once per page per consent state; `track` is recreated every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consent, dishSlug]);
  return null;
}

export function FavouriteButton({ dishSlug, dishName }: { dishSlug: string; dishName: string }) {
  const guest = useGuest();
  if (guest.consent !== 'yes') return null;
  const on = guest.favourites.includes(dishSlug);
  return (
    <button
      type="button"
      className="fav-btn"
      aria-pressed={on}
      aria-label={on ? `Remove ${dishName} from favourites` : `Add ${dishName} to favourites`}
      onClick={() => guest.toggleFavourite(dishSlug)}
    >
      <FoodIcon name={on ? 'heart' : 'heartEmpty'} size={30} />
    </button>
  );
}

/** "Welcome back" + favourites / usual / try-something-new rows. */
export function ForYou({ table }: { table?: string }) {
  const guest = useGuest();
  const recs = guest.recommendations;
  if (guest.consent !== 'yes' || !recs) return null;

  const rows: { title: string; items: RecCard[] }[] = [
    { title: 'Your favourites', items: recs.favourites },
    { title: 'Your usual', items: recs.usual },
    { title: 'Try something new', items: recs.tryNew },
  ].filter(row => row.items.length > 0);
  if (rows.length === 0 && !guest.lastTime && !guest.toRate.length) return null;

  const href = (slug: string) => `/dish/${slug}${table ? `?table=${encodeURIComponent(table)}` : ''}`;
  return (
    <section className="foryou" aria-label="For you">
      <p className="foryou__hello">{guest.returning ? 'Welcome back!' : 'Picked for you'}</p>
      <LastTime table={table} />
      {guest.toRate.length ? <RateDishes /> : null}
      {rows.map(row => (
        <div key={row.title} className="foryou__row">
          <h2 className="foryou__title">{row.title}</h2>
          <ul className="foryou__list">
            {row.items.map(item => (
              <li key={item.id}>
                <Link href={href(item.slug)} className={`foryou__chip${item.inStock ? '' : ' foryou__chip--out'}`}>
                  <span className={`diet diet--${item.diet}`} aria-hidden="true" />
                  <span className="foryou__name">{item.name}</span>
                  <span className="foryou__price">{item.inStock ? `₹${item.price}` : 'Sold out'}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/** Footer control so guests can turn personalisation off / back on. */
export function PrivacyControl() {
  const guest = useGuest();
  if (guest.consent === 'loading' || guest.consent === 'unset') return null;
  return guest.consent === 'yes' ? (
    <button type="button" className="privacy-link" onClick={() => guest.forget()}>
      Stop personalising and forget me on this phone
    </button>
  ) : (
    <button type="button" className="privacy-link" onClick={() => guest.answerConsent('yes')}>
      Turn on personalised suggestions
    </button>
  );
}

function ago(iso: string): string {
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  if (days < 1) return 'earlier today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? 'a month ago' : `${months} months ago`;
}

/** "Last time you had…" with one tap to put it all back in the cart. */
export function LastTime({ table }: { table?: string }) {
  const guest = useGuest();
  const [added, setAdded] = useState(false);
  const last = guest.lastTime;
  if (!last) return null;
  const again = last.items.filter(i => i.available && guest.ratings[i.slug] !== -1);
  return (
    <div className="foryou__row lasttime">
      <h2 className="foryou__title">Last time ({ago(last.at)}) you had</h2>
      <ul className="foryou__list">
        {last.items.map(item => (
          <li key={item.id} className={`lasttime__item${item.available ? '' : ' foryou__chip--out'}`}>
            <span className={`diet diet--${item.diet}`} aria-hidden="true" />
            <span className="foryou__name">{item.quantity > 1 ? `${item.quantity} × ` : ''}{item.name}</span>
            <RateButtons slug={item.slug} name={item.name} />
          </li>
        ))}
      </ul>
      {table && again.length ? (
        <button
          type="button"
          className="btn-primary lasttime__again"
          onClick={() => {
            addLinesToCart(table, again.map(i => ({ id: i.id, name: i.name, price: i.price, diet: i.diet, quantity: i.quantity })));
            setAdded(true);
          }}
          disabled={added}
        >
          {added ? 'Added to your order ✓' : `Order again · ₹${again.reduce((n, i) => n + i.price * i.quantity, 0)}`}
        </button>
      ) : null}
    </div>
  );
}

function RateButtons({ slug, name }: { slug: string; name: string }) {
  const guest = useGuest();
  const rating = guest.ratings[slug];
  return (
    <span className="rate" role="group" aria-label={`Did you like ${name}?`}>
      <button type="button" aria-pressed={rating === 1} aria-label={`Liked ${name}`} onClick={() => guest.rate(slug, 1)}>👍</button>
      <button type="button" aria-pressed={rating === -1} aria-label={`Didn't like ${name}`} onClick={() => guest.rate(slug, -1)}>👎</button>
    </span>
  );
}

/** After the meal: one tap per dish. Shown on the paid bill and on the menu the same day. */
export function RateDishes({ refresh = false }: { refresh?: boolean }) {
  const guest = useGuest();
  const [dishes, setDishes] = useState(guest.toRate);
  const { reload } = guest;
  useEffect(() => {
    if (refresh) reload();
  }, [refresh, reload]);
  useEffect(() => {
    // Keep dishes on screen after they are rated, so the choice stays visible.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDishes(previous => [...previous, ...guest.toRate.filter(d => !previous.some(p => p.slug === d.slug))]);
  }, [guest.toRate]);
  if (guest.consent !== 'yes' || !dishes.length) return null;
  return (
    <div className="foryou__row ratedishes">
      <h2 className="foryou__title">How was your food?</h2>
      <ul className="foryou__list">
        {dishes.map(dish => (
          <li key={dish.slug} className="lasttime__item">
            <span className="foryou__name">{dish.name}</span>
            <RateButtons slug={dish.slug} name={dish.name} />
          </li>
        ))}
      </ul>
      <p className="order__fine">Helps us suggest dishes you will love next time.</p>
    </div>
  );
}
