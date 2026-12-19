import type { Metadata } from 'next';
import { business, businessName, fullAddress } from '@/config/business';
import { LegalPage } from '@/components/LegalPage';

export const metadata: Metadata = { title: 'Contact us — SKYPARK CAFE' };

export default function ContactPage() {
  const tel = business.phone.replace(/[^\d+]/g, '');
  return (
    <LegalPage crumb="Contact" title="Contact us" updated="19 December 2026">
      <p>For help with an order, a bill, a payment or a refund, ask our staff at the cafe or reach us here.</p>
      <dl className="legal__contact">
        <dt>Business</dt><dd>{businessName()}</dd>
        {fullAddress() ? <><dt>Address</dt><dd>{fullAddress()}</dd></> : null}
        {business.phone ? <><dt>Phone</dt><dd><a href={`tel:${tel}`}>{business.phone}</a></dd></> : null}
        {business.email ? <><dt>Email</dt><dd><a href={`mailto:${business.email}`}>{business.email}</a></dd></> : null}
        {business.hours ? <><dt>Open</dt><dd>{business.hours}</dd></> : null}
        {business.gstin ? <><dt>GSTIN</dt><dd>{business.gstin}</dd></> : null}
      </dl>
      <p>We reply to emails within 2 working days. For a payment problem, please include your table number, the date and the amount, or the Razorpay payment ID from your receipt.</p>
    </LegalPage>
  );
}
