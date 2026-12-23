/** Loyalty card designs members can pick. Looks are in app/cards.css, patterns in public/cards. */
export const CARD_DESIGNS = [
  { key: 'platinum', name: 'Platinum', wordmark: 'orange' },
  { key: 'afterdark', name: 'After Dark', wordmark: 'orange' },
  { key: 'goldenhour', name: 'Golden Hour', wordmark: 'cream' },
  { key: 'chilli', name: 'Red Chilli', wordmark: 'cream' },
  { key: 'dancefloor', name: 'Dance Floor', wordmark: 'cream' },
  { key: 'terrace', name: 'Terrace', wordmark: 'cream' },
  { key: 'opensky', name: 'Open Sky', wordmark: 'cream' },
  { key: 'latte', name: 'Latte', wordmark: 'orange' },
] as const;

export type CardDesign = (typeof CARD_DESIGNS)[number]['key'];
export const DEFAULT_DESIGN: CardDesign = 'platinum';

export const isCardDesign = (v: unknown): v is CardDesign => CARD_DESIGNS.some(d => d.key === v);
/** The design to show: anything unknown (say, one we retire) falls back to the default. */
export const cardDesign = (v: unknown) => CARD_DESIGNS.find(d => d.key === v) ?? CARD_DESIGNS[0];
