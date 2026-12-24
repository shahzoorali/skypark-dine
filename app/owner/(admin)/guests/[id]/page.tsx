import type { Metadata } from 'next';
import Link from 'next/link';
import { Fragment } from 'react';
import { notFound } from 'next/navigation';
import { requireOwner } from '@/lib/owner/auth';
import { guestStore } from '@/lib/guests';
import { COMPANY, bringBack, insight, knowState, syncVisits } from '@/lib/member';
import { loadOrderingMode } from '@/lib/orderingMode';
import { NOT_NOW, NOT_TRACKED, STATUS, contactState, statusOf } from '@/lib/owner/members';
import { getMenu } from '@/lib/petpooja';
import { slugify } from '@/lib/photos';
import { allChats, chatCode } from '@/lib/chats';
import { isComplete } from '@/lib/profileCore';
import { cardRupees, displayName, maskPhone } from '@/lib/owner/guests';
import { logView } from '@/lib/owner/log';
import { person, plural, rupees, when } from '@/lib/owner/format';
import { ContactMember, ForgetGuest, LoyaltyAdjust, PhoneReveal } from '@/components/admin/actions';
import { Card, Page, Pill } from '@/components/admin/ui';

export const metadata: Metadata = { title: 'Guest — Skypark admin', robots: { index: false, follow: false } };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dm = (d?: { day: number; month: number }) => (d ? `${d.day} ${MONTHS[d.month - 1]}` : '—');
const HISTORY: Record<string, string> = { spend: 'Spend', gift: 'Gift unlocked', scratch: 'Gift opened', reward: 'Reward added', redeem: 'Reward used', stamp: 'Stamp', adjust: 'Adjusted' };

export default async function OwnerGuestPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireOwner('manager');
  const { id } = await params;
  const found = await guestStore.get(id);
  if (!found) notFound();
  await loadOrderingMode();
  const p = await syncVisits(found).catch(() => found);
  const know = knowState(p), habits = insight(p), reason = know === 'none' ? undefined : bringBack(p), contact = contactState(p);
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
    ['Instagram', d.instagram ? <a key="ig" href={`https://www.instagram.com/${d.instagram.handle}/`} target="_blank" rel="noopener noreferrer">@{d.instagram.handle}</a> : null],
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
          {know === 'none' ? null : (
            <Card title="Member profile" side={STATUS[statusOf(know, habits)]}>
              {know === 'on' ? (
                <>
                  <dl className="a-dl">
                    {([
                      ['Visits', habits.visits],
                      ['Comes every', habits.rhythm ? plural(habits.rhythm, 'day') : 'Known after three visits'],
                      ['Usually', [habits.weekday, habits.time].filter(Boolean).join(', ')],
                      ['Usual order', habits.usual.map(u => u.name).join(', ')],
                      ['Comes with', habits.company && COMPANY[habits.company]],
                      ['Table', habits.table],
                      ['Average bill', habits.avgBill && rupees(habits.avgBill)],
                      ['Paid in the app', habits.paid ? rupees(habits.paid) : null],
                      ['Food needs', p.member?.needs?.map(n => n.need).join(', ')],
                    ] as [string, React.ReactNode][]).filter(([, v]) => v).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}
                  </dl>
                  {p.member?.needs?.length ? <p className="a-dim a-small">Food needs are for serving them well. Don’t mention them in messages.</p> : null}
                  {p.member?.visits?.length ? (
                    <details><summary>Visits</summary>
                      <ul className="a-time">
                        {p.member.visits.slice(0, 20).map(v => (
                          <li key={v.id}><span className="a-dim">{when(v.at)}</span><span>Table {v.table}{v.bill ? `, bill ${rupees(v.bill)}` : ''}{v.paid ? `, paid ${rupees(v.paid)}` : ''}{v.test ? ' (test, not counted)' : ''}
                            <span className="a-item__sub">{[v.company && COMPANY[v.company], v.mine?.length ? `Had ${v.items?.filter(i => v.mine!.includes(i.slug)).map(i => i.name).join(', ')}` : v.items?.length ? `Table had ${v.items.map(i => i.name).join(', ')}` : ''].filter(Boolean).join('. ')}</span></span></li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </>
              ) : <p className="a-dim">{NOT_TRACKED[know]}. {know === 'off' ? 'We keep none of their visits.' : 'The app asks on their loyalty card and after they pay. Visits are saved once they say yes.'}</p>}
              {reason ? (
                <div style={{ marginTop: 16 }}><h3>{reason.why}</h3>
                  <ContactMember id={p.id} name={displayName(p)} message={reason.message} notNow={NOT_NOW[contact]} />
                </div>
              ) : null}
            </Card>
          )}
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
