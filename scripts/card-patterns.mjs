/**
 * Draws the loyalty card patterns into public/cards/*.svg (our own artwork).
 * Colours live in app/cards.css; these are only light and shade on top.
 *   node scripts/card-patterns.mjs
 */
import { writeFileSync } from 'node:fs';

const W = 352, H = 222;
const f = n => +n.toFixed(1);
const save = (name, body, w = W, h = H) =>
  writeFileSync(new URL(`../public/cards/${name}.svg`, import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice">${body}</svg>\n`);

// Waves: ridges that draw together left of the middle, then ripple out to the right.
{
  const STEP = 9; // gap between ridges where they are closest
  const y = (x, i) => {
    const u = x / W;
    const spread = 0.62 + 3.2 * Math.max(0, 0.42 - u) ** 1.6 + 1.5 * Math.max(0, u - 0.42) ** 1.5;
    const ripple = Math.max(0, u - 0.3) * 26 * Math.sin((u - 0.3) * 8 + i * 0.16);
    return H * 0.46 + (u - 0.42) * 46 + i * STEP * spread + ripple;
  };
  const xs = Array.from({ length: 20 }, (_, i) => -8 + i * 19.4);
  let ridges = '';
  for (let i = -26; i <= 26; i++) {
    const top = xs.map(x => y(x, i)), low = xs.map(x => y(x, i + 1));
    if (Math.max(...low) < 0 || Math.min(...top) > H) continue; // off the card
    ridges += `<path d="M${xs.map((x, n) => `${f(x)} ${f(top[n])}`).join('L')}L${xs.map((x, n) => `${f(x)} ${f(low[n])}`).reverse().join('L')}Z"/>`;
  }
  save('waves', `<defs><linearGradient id="r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".13"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity=".07"/><stop offset="1" stop-color="#fff" stop-opacity=".12"/></linearGradient></defs><g fill="url(#r)" stroke="#fff" stroke-opacity=".17" stroke-width=".8">${ridges}</g>`);
}

// Spokes: beams of light crossing from points around the edge, like a dance floor.
{
  let d = '';
  for (const [cx, cy, turn] of [[40, -10, 4], [300, -20, 9], [372, 120, 2], [210, 240, 6], [-20, 170, 11]]) {
    for (let a = turn; a < 360; a += 15) {
      const r = (a * Math.PI) / 180;
      d += `M${cx} ${cy}L${f(cx + 460 * Math.cos(r))} ${f(cy + 460 * Math.sin(r))}`;
    }
  }
  save('spokes', `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width=".7"/>`);
}

// Beans: overlapping cup rings with a coffee bean in each gap. Repeats.
{
  const S = 48;
  const ring = (x, y) => `<circle cx="${x}" cy="${y}" r="24"/><circle cx="${x}" cy="${y}" r="20.5"/>`;
  const bean = (x, y, turn) => `<g transform="translate(${x} ${y}) rotate(${turn})"><ellipse rx="4.6" ry="7"/><path d="M0-7C3-3-3 3 0 7"/></g>`;
  save('beans', `<g fill="none" stroke="#fff" stroke-opacity=".26" stroke-width=".9">${[[0, 0], [S, 0], [0, S], [S, S], [S / 2, S / 2]].map(p => ring(...p)).join('')}${bean(S / 2, S / 2, 40)}${[[0, 0], [S, 0], [0, S], [S, S]].map(p => bean(...p, -40)).join('')}</g>`, S, S);
}

// Blade: two slim wedges fanning out to the right edge.
save('blade', `<defs><linearGradient id="a"><stop offset=".1" stop-color="#F37021" stop-opacity=".25"/><stop offset="1" stop-color="#B34A0C"/></linearGradient><linearGradient id="b"><stop offset=".2" stop-color="#D4A847" stop-opacity="0"/><stop offset="1" stop-color="#8A6A1F"/></linearGradient></defs><path d="M0 74 352 50V68Z" fill="url(#b)"/><path d="M0 73 352 68V100L0 79Z" fill="url(#a)"/><path d="M0 73 352 68" stroke="#FFB27A" stroke-opacity=".7" stroke-width=".8"/>`);

// Grain: fine speckle, so flat colour looks like printed card. Repeats.
save('grain', `<filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 1.4 -.55"/></filter><rect width="160" height="160" filter="url(#g)" opacity=".35"/>`, 160, 160);
