'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FoodIcon } from '@/components/FoodIcons';
import { addLinesToCart, tableCode, useTableSession } from '@/components/Ordering';
import { clearPastOrders, visitEnded } from '@/lib/visit';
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
  googleSignIn?: boolean;
  account?: { email: string; name?: string; picture?: string };
  returning: boolean;
  /** Loyalty member, and whether they said we may get to know them. */
  member?: 'none' | 'ask' | 'on' | 'off';
  /** The waiter's opening line for a member who comes back. */
  hello?: string;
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
  signOut: () => Promise<void>;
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
        googleSignIn: Boolean(data.googleSignIn),
        account: data.account,
        returning: Boolean(data.returning),
        member: data.member,
        hello: data.hello,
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

  // A member's phone on a table's link: note the visit, once per table and tab.
  const { member } = state;
  useEffect(() => {
    if (member !== 'on') return;
    const table = new URLSearchParams(location.search).get('table');
    if (!table || visitEnded(table)) return;
    // A scan is a fresh load. A phone reopening an old tab, maybe at home, is not a visit.
    if ((performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type !== 'navigate') return;
    const done = `skypark.here.${table}`;
    try { if (Date.now() - Number(sessionStorage.getItem(done)) < 3 * 60 * 60 * 1000) return; } catch {}
    fetch('/api/member', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'here', table, k: tableCode(table) }), keepalive: true })
      .then(r => r.json())
      .then(r => { if (r.ok) try { sessionStorage.setItem(done, String(Date.now())); } catch {} })
      .catch(() => {});
  }, [member]);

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
    async signOut() {
      await fetch('/api/auth/logout', { method: 'POST' });
      await load();
    },
    async forget() {
      await fetch('/api/guest', { method: 'DELETE' });
      clearPastOrders();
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
  // Not while they are still eating: a table with rounds on it rates after paying (/thanks).
  const visit = useTableSession(table);
  const rateNow = guest.toRate.length > 0 && (!table || (visit !== null && !visit.session?.kots.length));
  if (guest.consent !== 'yes' || !recs) return null;

  const rows: { title: string; items: RecCard[] }[] = [
    { title: 'Your favourites', items: recs.favourites },
    { title: 'Your usual', items: recs.usual },
    { title: 'Try something new', items: recs.tryNew },
  ].filter(row => row.items.length > 0);
  if (rows.length === 0 && !guest.lastTime && !rateNow) return null;

  const href = (slug: string) => `/dish/${slug}${table ? `?table=${encodeURIComponent(table)}` : ''}`;
  return (
    <section className="foryou" aria-label="For you">
      <p className="foryou__hello">{guest.returning ? 'Welcome back!' : 'Picked for you'}</p>
      <LastTime table={table} />
      {rateNow ? <RateDishes /> : null}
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

/** "Sign in with Google" so the profile follows the guest to any phone. Gone once signed in: see ProfileButton. */
export function AccountBar() {
  const guest = useGuest();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('signin')) return;
    // Read once from the address bar after Google sends the guest back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFailed(url.searchParams.get('signin') === 'failed');
    url.searchParams.delete('signin');
    window.history.replaceState(null, '', url);
  }, []);
  if (guest.consent === 'loading' || !guest.googleSignIn || guest.account) return null;

  return (
    <div className="account account--out">
      <GoogleButton />
      <p className="account__why">
        {failed ? 'Sign-in didn’t go through. Please try again.' : 'Keeps your orders, favourites and loyalty card on any phone. We only use your name and email.'}{' '}<Link href="/privacy">Privacy</Link>
      </p>
    </div>
  );
}

/** Who is signed in, and the only way to sign out. Asks first, so a stray tap does nothing. */
export function SignedInAs() {
  const router = useRouter();
  const guest = useGuest();
  const [sure, setSure] = useState(false);
  if (!guest.account) return null;
  return (
    <section className="account" aria-label="Your account">
      <span className="account__email">{sure ? 'Sign out on this phone?' : `Signed in as ${guest.account.email}`}</span>
      {sure ? (
        <>
          <button type="button" className="account__out" onClick={() => setSure(false)}>Stay signed in</button>
          <button type="button" className="account__out" onClick={async () => { await guest.signOut(); router.push('/'); }}>Yes, sign out</button>
        </>
      ) : <button type="button" className="account__out" onClick={() => setSure(true)}>Sign out</button>}
    </section>
  );
}

/** Google's sign-in button; brings the guest back to this page. */
export function GoogleButton({ label = 'Sign in with Google', className = '', returnTo }: { label?: string; className?: string; returnTo?: string }) {
  const here = returnTo ?? (typeof window === 'undefined' ? '/' : window.location.pathname + window.location.search);
  return (
  <a className={`gbtn ${className}`} href={`/api/auth/google?returnTo=${encodeURIComponent(here)}`}>
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
    </svg>
    {label}
  </a>
  );
}
