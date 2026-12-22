import { Breadcrumbs } from '@/components/Breadcrumbs';
import { PastOrders } from '@/components/PastOrders';

export const metadata = { title: 'My past orders — SKYPARK CAFE', robots: { index: false } };

export default function PastOrdersPage() {
  return (
    <main className="app dish">
      <header className="dish__bar">
        <Breadcrumbs trail={[{ label: 'Home', href: '/' }, { label: 'My past orders' }]} />
      </header>
      <div className="pastpage">
        <h1 className="home__h2">My past orders</h1>
        <PastOrders />
      </div>
    </main>
  );
}
