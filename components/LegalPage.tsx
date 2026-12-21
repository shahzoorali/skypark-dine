import Link from 'next/link';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { ReactNode } from 'react';

/** Shared frame for /privacy-style pages: back link, title, date, links to the others. */
export function LegalPage({ crumb, title, updated, children }: { crumb: string; title: string; updated: string; children: ReactNode }) {
  return (
    <main className="app dish">
      <header className="dish__bar">
        <Breadcrumbs trail={[{ label: 'Home', href: '/' }, { label: crumb }]} />
      </header>
      <article className="legal">
        <h1>{title}</h1>
        <p className="legal__updated">Last updated {updated}</p>
        {children}
        <LegalLinks />
      </article>
    </main>
  );
}

export function LegalLinks({ className = 'legal__links' }: { className?: string }) {
  return (
    <span className={className} role="navigation" aria-label="Policies">
      <Link href="/terms">Terms</Link> · <Link href="/refunds">Refunds and cancellations</Link> · <Link href="/privacy">Privacy</Link> · <Link href="/contact">Contact us</Link>
    </span>
  );
}
