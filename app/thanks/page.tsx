import { ThankYou } from '@/components/PastOrders';
import { Wordmark } from '@/components/Wordmark';

export const metadata = { title: 'Thank you — SKYPARK CAFE', robots: { index: false } };

export default function ThanksPage() {
  return (
    <main className="app thankspage">
      <Wordmark height={30} />
      <ThankYou />
    </main>
  );
}
