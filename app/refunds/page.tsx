import type { Metadata } from 'next';
import Link from 'next/link';
import { business } from '@/config/business';
import { LegalPage } from '@/components/LegalPage';

export const metadata: Metadata = { title: 'Refunds and cancellations — SKYPARK CAFE' };

export default function RefundsPage() {
  return (
    <LegalPage crumb="Refunds" title="Refunds and cancellations" updated="19 December 2026">
      <p>This app is for guests dining at {business.tradeName}. You order at your table and pay your bill here or at the counter. We don&apos;t deliver: every order is served at your table in the cafe.</p>

      <h2>Cancelling an order</h2>
      <ul>
        <li>You can cancel a dish until our kitchen starts preparing it. Ask our staff straight away and they will remove it from your bill.</li>
        <li>Once a dish is being prepared or has been served, it can&apos;t be cancelled.</li>
        <li>If a dish is unavailable after you ordered it, we remove it from your bill.</li>
      </ul>

      <h2>When we refund</h2>
      <ul>
        <li><strong>Charged twice, or charged the wrong amount:</strong> we refund the difference in full.</li>
        <li><strong>Paid for something you didn&apos;t get</strong> (a dish removed from your bill after you paid, or a dish not served): we refund that amount.</li>
        <li><strong>A problem with your food:</strong> tell our staff while you are at the cafe; we will replace the dish or take it off your bill.</li>
        <li><strong>Payment failed but money left your account:</strong> your bank or UPI app usually returns it automatically within {business.refundDays} working days. If it doesn&apos;t, contact us with the payment details.</li>
      </ul>
      <p>Food that was prepared and served as ordered is not refundable.</p>

      <h2>How refunds are paid</h2>
      <ul>
        <li>Refunds go back to the same card, UPI account or bank you paid with, through our payment partner Razorpay. We can&apos;t refund in cash for app payments.</li>
        <li>We start an approved refund within 2 working days. It then usually reaches you within {business.refundDays} working days, depending on your bank.</li>
        <li>Loyalty cups earned on a refunded payment are taken off your card. Loyalty rewards have no cash value and can&apos;t be refunded.</li>
      </ul>

      <h2>How to ask</h2>
      <p>Ask our staff at the cafe, or <Link href="/contact">contact us</Link> with your table number, the date, the amount and the Razorpay payment ID from your receipt.</p>
    </LegalPage>
  );
}
