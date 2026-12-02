import Link from 'next/link';
import { LoyaltyCard } from '@/components/Loyalty';

export const metadata = { title: 'Loyalty card — SKYPARK CAFE' };

export default function LoyaltyPage() {
  return (
    <main className="app dish">
      <header className="dish__bar">
        <Link href="/" className="dish__back" aria-label="Back to home">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg>
          Home
        </Link>
        <span className="dish__crumb">Loyalty</span>
      </header>
      <div className="loyalty-page">
        <LoyaltyCard />
      </div>
    </main>
  );
}
