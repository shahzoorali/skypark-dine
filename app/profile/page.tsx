import type { Metadata } from 'next';
import { MenuHeader } from '@/components/MenuHeader';
import { ProfileJourney } from '@/components/ProfileJourney';
import { ALLERGIES, DIETS, FOUND_VIA, countries } from '@/lib/profile';
import { safeReturnTo } from '@/lib/googleAuth';

export const metadata: Metadata = { title: 'Your profile — SKYPARK CAFE' };

type Props = { searchParams: Promise<{ next?: string }> };

export default async function ProfilePage({ searchParams }: Props) {
  const next = safeReturnTo((await searchParams).next ?? '/loyalty');
  return (
    <main className="app">
      <MenuHeader />
      <ProfileJourney
        next={next}
        countries={countries()}
        diets={[...DIETS]}
        allergies={[...ALLERGIES]}
        foundVia={[...FOUND_VIA]}
      />
    </main>
  );
}
