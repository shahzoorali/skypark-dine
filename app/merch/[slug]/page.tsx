import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { MenuHeader } from '@/components/MenuHeader';
import { MerchGallery } from '@/components/Merch';
import { findMerch } from '@/lib/merch';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await findMerch((await params).slug).catch(() => undefined);
  return { title: item ? `${item.title} — SKYPARK CAFE` : 'Merchandise — SKYPARK CAFE' };
}

/** One All That product; buying happens on allthatshop.in. */
export default async function MerchPage({ params }: Props) {
  const item = await findMerch((await params).slug);
  if (!item) notFound();

  return (
    <main className="app">
      <MenuHeader />
      <div className="subbar">
        <Link href="/#merch-title" className="dish__back">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg>
          Home
        </Link>
      </div>
      <article className="product">
        <MerchGallery item={item} />
        <div className="product__info">
          {item.brand || item.family ? <p className="product__kicker">{[item.family, item.brand].filter(Boolean).join(' · ')}</p> : null}
          <h1 className="product__title">{item.title}</h1>
          <p className="product__price">{item.price}</p>
          {item.sizes.length ? (
            <p className="product__sizes">{item.sizes.map(z => <span key={z}>{z}</span>)}</p>
          ) : null}
          <a className={`product__buy${item.inStock ? '' : ' is-out'}`} href={item.url} target="_blank" rel="noopener noreferrer">
            {item.inStock ? 'Buy from' : 'Sold out · see on'}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/allthat.svg" alt="All That" height={30} width={42} />
            <span aria-hidden="true">↗</span>
          </a>
          {item.description ? <p className="product__desc">{item.description}</p> : null}
        </div>
      </article>
    </main>
  );
}
