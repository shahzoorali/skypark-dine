'use client';

import Link, { useLinkStatus } from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

/** Marks its link while the next page is on its way (a tap always shows something). */
function Pending({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  return (
    <span className="crumbs__inner" data-pending={pending || undefined}>
      {children}
      {pending ? <span className="crumbs__spin" aria-hidden="true" /> : null}
    </span>
  );
}

export function CrumbLink({ children, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link {...props}>
      <Pending>{children}</Pending>
    </Link>
  );
}
