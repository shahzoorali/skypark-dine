import { Breadcrumbs } from '@/components/Breadcrumbs';
import { LoyaltyCard } from '@/components/Loyalty';
import { SignedInAs } from '@/components/Guest';
import { KnowMe } from '@/components/Member';
import Link from 'next/link';

export const metadata = { title: 'Loyalty card — SKYPARK CAFE' };

export default function LoyaltyPage() {
  return (
    <main className="app dish">
      <header className="dish__bar">
        <Breadcrumbs trail={[{ label: 'Home', href: '/' }, { label: 'Loyalty' }]} />
      </header>
      <div className="loyalty-page">
        <KnowMe />
        <LoyaltyCard />
        <Link href="/memory" className="chat__link knowme__link">What we know about you</Link>
        <SignedInAs />
      </div>
    </main>
  );
}
