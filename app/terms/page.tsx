import type { Metadata } from 'next';
import Link from 'next/link';
import { business, businessName } from '@/config/business';
import { loyalty } from '@/config/loyalty';
import { LegalPage } from '@/components/LegalPage';

export const metadata: Metadata = { title: 'Terms — SKYPARK CAFE' };

export default function TermsPage() {
  return (
    <LegalPage crumb="Terms" title="Terms and conditions" updated="19 December 2026">
      <p>These terms cover your use of app.skyparkcafe.in, the menu, ordering and payment app of {businessName()} (&ldquo;we&rdquo;, &ldquo;us&rdquo;). By using it you agree to them.</p>

      <h2>The service</h2>
      <ul>
        <li>The app is for guests dining at the cafe. You open it by scanning the QR code on your table.</li>
        <li>You can view the menu, ask the AI waiter, order to our kitchen, and pay your bill. You don&apos;t need an account to order or pay.</li>
        <li>Signing in with Google is optional. It keeps your history and loyalty card on any phone.</li>
      </ul>

      <h2>Orders and prices</h2>
      <ul>
        <li>Prices are in Indian rupees and shown before taxes. GST and any service charges are added on your bill, and the bill total is what you pay.</li>
        <li>An order is accepted when our kitchen confirms it. We may decline or remove a dish if it is unavailable.</li>
        <li>Prices and dishes may change. The price on your bill is the price when you ordered.</li>
        <li>Photos are for illustration; the dish served may look different.</li>
      </ul>

      <h2>Payments</h2>
      <ul>
        <li>Payments in the app are processed by Razorpay (cards, UPI, net banking and wallets). We never see or store your card details.</li>
        <li>You can pay the whole bill or split it with others at your table. You can also pay at the counter.</li>
        <li>Refunds and cancellations follow our <Link href="/refunds">refund and cancellation policy</Link>.</li>
      </ul>

      <h2>Allergies and the AI waiter</h2>
      <ul>
        <li>Allergen and ingredient information in the app is a guide. Unless a dish is marked as confirmed by our kitchen, it is an estimate. If you have an allergy, always tell our staff before ordering.</li>
        <li>The AI waiter can make mistakes. Prices, availability and allergens on your bill and from our staff take priority over what it says.</li>
      </ul>

      <h2>Loyalty card</h2>
      <ul>
        {loyalty.terms.filter(t => !/this phone/i.test(t)).map(t => <li key={t}>{t}</li>)}
        <li>The card needs a Google sign-in and a finished profile. We may change or end the programme with notice in the app; rewards already unlocked stay valid.</li>
        <li>We may cancel cups or rewards gained by misuse, such as payments later refunded or reversed.</li>
      </ul>

      <h2>Using the app fairly</h2>
      <p>Don&apos;t misuse the app: no fake orders, ordering for a table you aren&apos;t at, or trying to break or overload it. We may refuse service or block access if you do.</p>

      <h2>Your information</h2>
      <p>How we handle your information is set out in our <Link href="/privacy">privacy policy</Link>.</p>

      <h2>Liability</h2>
      <p>We work to keep the app accurate and available, but can&apos;t promise it will always be. To the extent the law allows, our liability for anything arising from the app is limited to the amount you paid for the order concerned. Nothing here limits your rights as a consumer under Indian law.</p>

      <h2>Law and disputes</h2>
      <p>These terms are governed by the laws of India. Disputes are subject to the courts of {business.jurisdiction}, Telangana.</p>

      <h2>Contact</h2>
      <p>Questions about these terms: <Link href="/contact">contact us</Link>.</p>
    </LegalPage>
  );
}
