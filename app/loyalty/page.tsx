import { Breadcrumbs } from '@/components/Breadcrumbs';
import { LoyaltyCard } from '@/components/Loyalty';

export const metadata = { title: 'Loyalty card — SKYPARK CAFE' };

export default function LoyaltyPage() {
  return (
    <main className="app dish">
      <header className="dish__bar">
        <Breadcrumbs trail={[{ label: 'Home', href: '/' }, { label: 'Loyalty' }]} />
      </header>
      <div className="loyalty-page">
        <LoyaltyCard />
      </div>
    </main>
  );
}
