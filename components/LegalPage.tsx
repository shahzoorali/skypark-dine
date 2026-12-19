import Link from 'next/link';
import type { ReactNode } from 'react';

/** Shared frame for /privacy-style pages: back link, title, date, links to the others. */
export function LegalPage({ crumb, title, updated, children }: { crumb: string; title: string; updated: string; children: ReactNode }) {
  return (
    <main className="app dish">
      <header className="dish__bar">
        <Link href="/" className="dish__back" aria-label="Back to home">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg>
          Home
        </Link>
        <span className="dish__crumb">{crumb}</span>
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
