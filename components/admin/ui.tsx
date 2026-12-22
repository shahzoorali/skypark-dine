import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Tone } from '@/lib/owner/format';
import { Icon } from './icons';

/** Building blocks for admin pages (work on the server and in the browser). */

export function Page({ title, sub, back, actions, narrow, children }: { title: ReactNode; sub?: ReactNode; back?: { href: string; label: string }; actions?: ReactNode; narrow?: boolean; children: ReactNode }) {
  return (
    <div className={`a-page${narrow ? ' a-page--narrow' : ''}`}>
      <header className="a-head">
        <div>
          {back ? <Link className="a-back" href={back.href}><span aria-hidden="true">←</span> {back.label}</Link> : null}
          <h1>{title}</h1>
          {sub ? <p className="a-sub">{sub}</p> : null}
        </div>
        {actions ? <div className="a-row a-noprint">{actions}</div> : null}
      </header>
      {children}
    </div>
  );
}

export function Card({ title, side, children }: { title?: ReactNode; side?: ReactNode; children: ReactNode }) {
  return (
    <section className="a-card">
      {title ? <div className="a-card__head"><h2>{title}</h2>{side ? <div className="a-dim a-small">{side}</div> : null}</div> : null}
      {children}
    </section>
  );
}

export function Pill({ tone = 'plain', dot = true, children }: { tone?: Tone; dot?: boolean; children: ReactNode }) {
  return <span className={`a-pill${tone === 'plain' ? '' : ` a-${tone}`}${dot ? '' : ' a-pill--none'}`}>{children}</span>;
}

export function Notice({ tone = 'plain', children }: { tone?: Tone; children: ReactNode }) {
  return <div className={`a-notice ${tone === 'plain' ? 'a-notice--plain' : `a-${tone}`}`} role={tone === 'bad' ? 'alert' : undefined}>{children}</div>;
}

export function Figures({ label, items }: { label: string; items: { name: string; value: ReactNode; note?: ReactNode }[] }) {
  return (
    <dl className="a-figs" aria-label={label}>
      {items.map(i => <div key={i.name}><dt>{i.name}</dt><dd>{i.value}{i.note ? <small>{i.note}</small> : null}</dd></div>)}
    </dl>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="a-card a-empty"><b>{title}</b>{children ? <p>{children}</p> : null}</div>;
}

/** A row of choices that are links, so filters can be bookmarked. */
export function Segments({ label, items }: { label: string; items: { href: string; label: string; on: boolean; count?: number }[] }) {
  return (
    <nav className="a-seg" aria-label={label}>
      {items.map(i => <Link key={i.href + i.label} href={i.href} scroll={false} className={i.on ? 'is-on' : undefined} aria-current={i.on ? 'true' : undefined}>{i.label}{i.count === undefined ? null : <small>{i.count}</small>}</Link>)}
    </nav>
  );
}

export function SearchForm({ action, q, placeholder, keep }: { action: string; q: string; placeholder: string; keep?: Record<string, string | undefined> }) {
  return (
    <form className="a-search" action={action} role="search">
      <Icon name="search" size={16} />
      <input key={q} className="a-in" type="search" name="q" defaultValue={q} placeholder={placeholder} aria-label={placeholder} />
      {Object.entries(keep ?? {}).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
    </form>
  );
}
