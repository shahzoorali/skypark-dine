import { CrumbLink } from '@/components/CrumbLink';

export interface Crumb {
  label: string;
  /** Leave out for the page you're on. */
  href?: string;
}

/**
 * Back arrow (to the nearest page above this one) plus the trail, with the
 * current page highlighted. Each link shows a spinner while it loads.
 */
export function Breadcrumbs({ trail }: { trail: Crumb[] }) {
  const parent = [...trail].reverse().find(c => c.href);
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      {parent?.href ? (
        <CrumbLink href={parent.href} className="crumbs__back" aria-label={`Back to ${parent.label}`}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg>
        </CrumbLink>
      ) : null}
      <ol className="crumbs__list">
        {trail.map((crumb, i) => {
          const here = i === trail.length - 1;
          return (
            <li key={`${crumb.label}-${i}`} className={here ? 'crumbs__item crumbs__item--here' : 'crumbs__item'}>
              {here || !crumb.href ? (
                <span className="crumbs__here" aria-current={here ? 'page' : undefined}>{crumb.label}</span>
              ) : (
                <CrumbLink href={crumb.href} className="crumbs__link">{crumb.label}</CrumbLink>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
