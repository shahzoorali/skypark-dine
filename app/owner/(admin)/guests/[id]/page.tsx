import type { Metadata } from 'next';
import Link from 'next/link';
import { Fragment } from 'react';
import { notFound } from 'next/navigation';
import { requireOwner } from '@/lib/owner/auth';
import { guestStore } from '@/lib/guests';
import { getMenu } from '@/lib/petpooja';
import { slugify } from '@/lib/photos';
import { allChats, chatCode } from '@/lib/chats';
import { isComplete } from '@/lib/profileCore';
import { cardRupees, displayName, maskPhone } from '@/lib/owner/guests';
import { logView } from '@/lib/owner/log';
import { person, plural, rupees, when } from '@/lib/owner/format';
import { ForgetGuest, LoyaltyAdjust, PhoneReveal } from '@/components/admin/actions';
import { Card, Page, Pill } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'Guest — Skypark admin', robots: { index: false, follow: false } };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dm = (d?: { day: number; month: number }) => (d ? `${d.day} ${MONTHS[d.month - 1]}` : '—');
const HISTORY: Record<string, string> = { spend: 'Spend', gift: 'Gift unlocked', scratch: 'Gift opened', reward: 'Reward added', redeem: 'Reward used', stamp: 'Stamp', adjust: 'Adjusted' };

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

  const rows: [string, React.ReactNode][] = [
    ['Phone', d.phone ? <PhoneReveal key="p" id={p.id} masked={maskPhone(d.phone.e164)!} /> : null],
    ['Email', p.account?.email],
    ['Birthday', d.birthday && dm(d.birthday)],
    ['Anniversary', d.anniversary && dm(d.anniversary)],
    ['Gender', d.gender],
    ['Diet', d.diet],
    ['Allergies', d.allergies?.join(', ')],
    ['Found us via', d.foundVia],
    ['Offers', d.offersConsent && (d.offersConsent.yes ? 'Yes please' : 'No thanks')],
    ['First visit', when(p.createdAt)],
  ];
  const note = (n?: string) => n?.replace(/^password:/, `${person('password')}:`);

  return (
    <Page
      back={{ href: '/owner/guests', label: 'Guests' }}
      title={<>{displayName(p)} {card ? <Pill tone="ok">Loyalty card</Pill> : p.account ? <Pill>{isComplete(d) ? 'Signed in' : 'Profile unfinished'}</Pill> : <Pill>Not signed in</Pill>}</>}
      sub={<>{plural(p.visits, 'visit')}, last {when(p.lastSeenAt)}</>}
    >
      <div className="a-cols">
        <div className="a-stack">
          <Card title="About">
            <dl className="a-dl">{rows.filter(([, v]) => v).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}</dl>
          </Card>
          <Card title="Orders" side={p.orders?.length ? plural(p.orders.length, 'order') : undefined}>
            {p.orders?.length ? (
              <ul className="a-time">
                {p.orders.slice(0, 20).map((o, i) => <li key={i}><span className="a-dim">{when(o.at)}</span><span>{rupees(o.total)} at table {o.table}<span className="a-item__sub">{o.items.map(it => `${it.quantity} ${it.name}`).join(', ')}</span></span></li>)}
              </ul>
            ) : <p className="a-dim">No orders through the app yet.</p>}
          </Card>
          <Card title="Taste">
            <dl className="a-dl">
              <dt>Favourites</dt><dd>{list(p.favourites)}</dd>
              <dt>Liked</dt><dd>{list(liked)}</dd>
              <dt>Didn’t like</dt><dd>{list(disliked)}</dd>
              <dt>Looked at</dt><dd>{list(p.recentlyViewed)}</dd>
            </dl>
          </Card>
        </div>
        <div className="a-stack">
          <Card title="Loyalty card" side={card ? `since ${when(card.joinedAt)}` : undefined}>
            {card ? (
              <>
                <div className="a-setting" style={{ marginBottom: 6 }}><span>{rupees(money.spend)} of {rupees(money.perGift)} to the next gift</span></div>
                <div className="a-meter"><span style={{ width: `${Math.min(100, (money.spend / money.perGift) * 100)}%` }} /></div>
                <dl className="a-dl" style={{ marginTop: 16 }}>
                  <dt>Spent in all</dt><dd>{rupees(money.total)}</dd>
                  <dt>Gifts to open</dt><dd>{card.giftsToOpen ?? 0}</dd>
                  <dt>Rewards</dt><dd>{card.rewardsAvailable} ready, {card.rewardsRedeemed} used</dd>
                </dl>
                <details style={{ marginTop: 16 }}><summary>Correct this card</summary><LoyaltyAdjust id={p.id} rewards={card.rewardsAvailable} /></details>
                {card.history.length ? (
                  <details><summary>History</summary>
                    <ul className="a-time">
                      {[...card.history].reverse().slice(0, 30).map((h, i) => (
                        <li key={i}><span className="a-dim">{when(h.at)}</span><span>{HISTORY[h.type] ?? h.type}{h.paise ? ` ${h.paise > 0 ? '+' : '−'}${rupees(Math.abs(h.paise) / 100)}` : ''}{h.note ? <span className="a-item__sub">{note(h.note)}</span> : null}</span></li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </>
            ) : <p className="a-dim">{p.account ? 'No card yet. They get one after finishing their profile.' : 'No card. They haven’t signed in.'}</p>}
          </Card>
          <Card title="AI waiter" side={`Memory ${p.memory?.consent ? (p.memory.consent.yes ? 'on' : 'declined') : 'not asked'}`}>
            {p.memory?.facts.length ? <><h3>What it remembers</h3><ul className="a-pairs">{p.memory.facts.map(f => <li key={f.id}><span>{f.text}</span></li>)}</ul><h3>Chats</h3></> : null}
            {theirChats.length ? (
              <ul className="a-list">
                {theirChats.slice(0, 10).map(c => (
                  <li key={c.id}><Link className="a-item" prefetch={false} href={`/owner/chats/${c.id}`}><span><span className="a-clip">{c.turns.find(t => t.role === 'user')?.text}</span><span className="a-item__sub">{when(c.updatedAt)}, {chatCode(c.id)}</span></span></Link></li>
                ))}
              </ul>
            ) : <p className="a-dim">No saved chats.</p>}
          </Card>
          {admin.role === 'owner' ? <Card title="Delete their data"><ForgetGuest id={p.id} name={displayName(p)} /></Card> : null}
        </div>
      </div>
    </Page>
  );
}
