import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireOwner } from '@/lib/owner/auth';
import { guestStore } from '@/lib/guests';
import { getMenu } from '@/lib/petpooja';
import { slugify } from '@/lib/photos';
import { allChats, chatCode } from '@/lib/chats';
import { isComplete } from '@/lib/profileCore';
import { cardRupees, displayName, maskPhone } from '@/lib/owner/guests';
import { logView } from '@/lib/owner/log';
import { OwnerNav } from '@/components/OwnerNav';
import { ForgetGuest, LoyaltyAdjust, PhoneReveal } from '@/components/OwnerGuests';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Guest — SKYPARK CAFE', robots: { index: false, follow: false } };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dm = (d?: { day: number; month: number }) => (d ? `${d.day} ${MONTHS[d.month - 1]}` : '—');
const when = (iso?: string) =>
  iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';
const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const HISTORY: Record<string, string> = { spend: 'Spend', gift: 'Gift unlocked', scratch: 'Gift scratched', reward: 'Reward added', redeem: 'Reward used', stamp: 'Stamp', adjust: 'Adjusted' };

export default async function OwnerGuestPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireOwner('manager');
  const { id } = await params;
  const p = await guestStore.get(id);
  if (!p) notFound();
  await logView(admin.email, 'viewed guest', `${displayName(p)} (${p.id.slice(0, 8)})`);

  const [menu, chats] = await Promise.all([getMenu().catch(() => undefined), allChats()]);
  const names = new Map(menu?.categories.flatMap(c => c.items.map(i => [slugify(i.name), i.name] as const)) ?? []);
  const dish = (slug: string) => names.get(slug) ?? slug.replace(/-/g, ' ');
  const list = (slugs: string[]) => (slugs.length ? slugs.slice(0, 12).map(dish).join(', ') : '—');
  const d = p.details ?? {};
  const card = p.loyalty;
  const money = cardRupees(p);
  const theirChats = chats.filter(c => c.guestId === p.id);
  const liked = Object.entries(p.ratings ?? {}).filter(([, v]) => v === 1).map(([s]) => s);
  const disliked = Object.entries(p.ratings ?? {}).filter(([, v]) => v === -1).map(([s]) => s);

  return (
    <main className="app owner">
      <OwnerNav admin={admin} active="/owner/guests" />
      <header className="owner__head">
        <div>
          <h1 className="owner__title">{displayName(p)}</h1>
          <p className="owner__sub">
            <Link href="/owner/guests">← All guests</Link> · {p.account ? p.account.email : 'not signed in'} · {p.visits} visit{p.visits === 1 ? '' : 's'} · first {when(p.createdAt)} · last {when(p.lastSeenAt)}
          </p>
        </div>
      </header>

      <div className="owner__grid">
        <section className="owner__card">
          <h2 className="owner__h2">Profile {p.account ? (isComplete(d) ? <span className="owner__count">done</span> : <span className="owner__muted">· not finished</span>) : null}</h2>
          <dl className="oguest__dl">
            <dt>Name</dt><dd>{[d.firstName, d.lastName].filter(Boolean).join(' ') || p.account?.name || '—'}</dd>
            <dt>Phone</dt><dd>{d.phone ? <><PhoneReveal id={p.id} masked={maskPhone(d.phone.e164)!} /> <span className="owner__muted">checked via {d.phone.verifiedVia}</span></> : '—'}</dd>
            <dt>Birthday</dt><dd>{dm(d.birthday)}</dd>
            <dt>Gender</dt><dd>{d.gender ?? '—'}</dd>
            <dt>Diet</dt><dd>{d.diet ?? '—'}</dd>
            <dt>Allergies</dt><dd>{d.allergies?.length ? d.allergies.join(', ') : '—'}</dd>
            <dt>Anniversary</dt><dd>{dm(d.anniversary)}</dd>
            <dt>Found us via</dt><dd>{d.foundVia ?? '—'}</dd>
            <dt>Offers</dt><dd>{d.offersConsent ? (d.offersConsent.yes ? `Yes (since ${when(d.offersConsent.at)})` : 'No') : '—'}</dd>
            <dt>Google</dt><dd>{p.account ? `linked ${when(p.account.linkedAt)}` : '—'}</dd>
          </dl>
        </section>

        <section className="owner__card">
          <h2 className="owner__h2">Loyalty</h2>
          {card ? (
            <>
              <dl className="oguest__dl">
                <dt>Member since</dt><dd>{when(card.joinedAt)}</dd>
                <dt>This card</dt><dd>{rupees(money.spend)} of {rupees(money.perGift)}</dd>
                <dt>All-time spend</dt><dd>{rupees(money.total)}</dd>
                <dt>Gifts to open</dt><dd>{card.giftsToOpen ?? 0}</dd>
                <dt>Rewards</dt><dd>{card.rewardsAvailable} ready · {card.rewardsRedeemed} used</dd>
              </dl>
              <h3 className="owner__h3">Adjust</h3>
              <LoyaltyAdjust id={p.id} rewards={card.rewardsAvailable} />
              {card.history.length ? (
                <>
                  <h3 className="owner__h3">History</h3>
                  <ul className="olog">
                    {[...card.history].reverse().slice(0, 30).map((h, i) => (
                      <li key={i}><span className="owner__muted">{when(h.at)}</span>
                        <span>{HISTORY[h.type] ?? h.type}{h.paise ? ` ${h.paise > 0 ? '+' : '−'}${rupees(Math.abs(h.paise) / 100)}` : ''}{h.note ? <span className="owner__muted"> — {h.note}</span> : null}</span></li>
                    ))}
                  </ul>
                </>
              ) : null}
            </>
          ) : <p className="owner__fine">No loyalty card{p.account ? ' yet (profile not finished)' : ' — not signed in'}.</p>}
        </section>

        <section className="owner__card">
          <h2 className="owner__h2">Orders <span className="owner__count">{p.orders?.length ?? 0}</span></h2>
          {p.orders?.length ? (
            <ul className="olog">
              {p.orders.slice(0, 20).map((o, i) => (
                <li key={i}><span className="owner__muted">{when(o.at)} · table {o.table} · {rupees(o.total)}</span>
                  <span>{o.items.map(it => `${it.quantity}× ${it.name}`).join(', ')}</span></li>
              ))}
            </ul>
          ) : <p className="owner__fine">No orders through the app yet.</p>}
        </section>

        <section className="owner__card">
          <h2 className="owner__h2">Taste</h2>
          <dl className="oguest__dl">
            <dt>Favourites</dt><dd>{list(p.favourites)}</dd>
            <dt>Liked</dt><dd>{list(liked)}</dd>
            <dt>Didn&apos;t like</dt><dd>{list(disliked)}</dd>
            <dt>Recently viewed</dt><dd>{list(p.recentlyViewed)}</dd>
          </dl>
        </section>

        <section className="owner__card">
          <h2 className="owner__h2">AI waiter</h2>
          <p className="owner__fine">Memory: {p.memory?.consent ? (p.memory.consent.yes ? 'on' : 'off (guest said no)') : 'not asked yet'}</p>
          {p.memory?.facts.length ? (
            <ul className="owner__list">{p.memory.facts.map(f => <li key={f.id}><span>{f.text}</span><span className="owner__muted">{f.kind}</span></li>)}</ul>
          ) : null}
          <h3 className="owner__h3">Chats <span className="owner__muted">{theirChats.length}</span></h3>
          {theirChats.length ? (
            <ul className="ochat__list">
              {theirChats.slice(0, 10).map(c => (
                <li key={c.id}><Link className="ochat__item" prefetch={false} href={`/owner/chats/${c.id}`}>
                  <span className="ochat__q">“{(c.turns.find(t => t.role === 'user')?.text ?? '').slice(0, 90)}”</span>
                  <span className="owner__muted">{chatCode(c.id)} · {when(c.updatedAt)} · {c.turns.filter(t => t.role === 'user').length} msgs</span>
                </Link></li>
              ))}
            </ul>
          ) : <p className="owner__fine">No saved chats.</p>}
        </section>
      </div>

      {admin.role === 'owner' ? (
        <section className="owner__card">
          <h2 className="owner__h2">Forget</h2>
          <ForgetGuest id={p.id} name={displayName(p)} />
        </section>
      ) : null}
    </main>
  );
}
