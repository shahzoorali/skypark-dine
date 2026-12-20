import type { Metadata } from 'next';
import Link from 'next/link';
import { Wordmark } from '@/components/Wordmark';

export const metadata: Metadata = { title: 'Page not found — SKYPARK CAFE' };

export default function NotFound() {
  return (
    <main className="app notfound">
      <Wordmark height={30} />
      <h1 className="notfound__title">This page isn&rsquo;t on the menu</h1>
      <p className="notfound__text">The link may be old or mistyped. Everything we serve is on the menu.</p>
      <Link href="/" className="notfound__btn">Back to the menu</Link>
    </main>
  );
}
