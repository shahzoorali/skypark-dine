'use client';

import { useState } from 'react';
import { CARD_DESIGNS, type CardDesign } from '@/lib/cardDesigns';

/** Lets a member pick how their card looks. The card above changes as they tap. */
export function CardDesigns({ value, onChange }: { value: CardDesign; onChange: (design: CardDesign) => void }) {
  const [open, setOpen] = useState(false);
  if (!open) return <div className="cdesign"><button type="button" className="btn-outline cdesign__open" onClick={() => setOpen(true)}>Change card design</button></div>;
  return (
    <div className="cdesign">
      <fieldset className="cdesign__list">
        <legend>Pick your card design</legend>
        {CARD_DESIGNS.map(d => (
          <label key={d.key} className="cdesign__item">
            <input type="radio" name="card-design" value={d.key} checked={d.key === value} onChange={() => onChange(d.key)} />
            <span className="cdesign__art" data-design={d.key} aria-hidden="true" />
            <span>{d.name}</span>
          </label>
        ))}
        <button type="button" className="btn-outline cdesign__done" onClick={() => setOpen(false)}>Done</button>
      </fieldset>
    </div>
  );
}
