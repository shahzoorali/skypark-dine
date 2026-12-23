'use client';

import Link from 'next/link';
import { usePhoto } from '@/components/cardPhoto';
import { useGuest } from '@/components/Guest';

/** Top right once signed in: the guest's picture, opening their card and profile. */
export function ProfileButton() {
  const { account } = useGuest();
  const [photo] = usePhoto();
  if (!account) return null;
  const picture = photo ?? account.picture;
  return (
    <Link href="/loyalty" className="header__me" aria-label="Your profile and loyalty card">
      <span aria-hidden="true">{(account.name || account.email)[0]?.toUpperCase()}</span>
      {picture ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={picture} alt="" width={40} height={40} referrerPolicy="no-referrer" onError={e => { e.currentTarget.hidden = true; }} />
      ) : null}
    </Link>
  );
}
