import type { Metadata, Viewport } from 'next';
import './globals.css';
import { GuestProvider } from '@/components/Guest';
import { RadioBar } from '@/components/Radio';
import { NavProgress } from '@/components/NavProgress';
import { Suspense } from 'react';

export const metadata: Metadata = {
  title: 'SKYPARK CAFE — Menu',
  description: 'The dine-in menu at Skypark Cafe, Banjara Hills, Hyderabad.',
};

export const viewport: Viewport = {
  themeColor: '#2D2D2D',
  viewportFit: 'cover',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Suspense fallback={null}><NavProgress /></Suspense>
        <RadioBar />
        <GuestProvider>{children}</GuestProvider>
      </body>
    </html>
  );
}
