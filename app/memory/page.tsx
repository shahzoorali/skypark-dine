import type { Metadata } from 'next';
import { MenuHeader } from '@/components/MenuHeader';
import { MemoryPanel } from '@/components/MemoryPanel';

export const metadata: Metadata = { title: 'What your waiter remembers — SKYPARK CAFE' };

export default function MemoryPage() {
  return (
    <main className="app">
      <MenuHeader />
      <MemoryPanel />
    </main>
  );
}
