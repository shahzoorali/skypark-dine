import type { Metadata, Viewport } from 'next';
import './globals.css';
import './cards.css';
import { GuestProvider } from '@/components/Guest';
import { RadioBar } from '@/components/Radio';
import { NavProgress } from '@/components/NavProgress';
import { RoomTurn } from '@/components/RoomTurn';
import { VisitGuard } from '@/components/VisitGuard';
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
    <html lang="en" style={{ viewTransitionName: 'root' }}>
      <body>
        <Suspense fallback={null}><NavProgress /></Suspense>
        <Suspense fallback={null}><VisitGuard /></Suspense>
        <RoomTurn />
        <RadioBar />
        <GuestProvider>{children}</GuestProvider>
      </body>
    </html>
  );
}
