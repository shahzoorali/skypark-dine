import { Wordmark } from '@/components/Wordmark';

/** Skypark Services — coming-soon teaser (placeholder). */
export function ServicesTeaser() {
  return (
    <section className="services" aria-labelledby="services-title">
      <span className="services__badge">Coming soon</span>
      <h2 id="services-title" className="services__title"><Wordmark tone="cream" height={34} /> Services</h2>
      <p className="services__text">Arrive in style. Chauffeured luxury rides to and from Skypark, private events and more.</p>
      <ul className="services__list">
        <li>Limousine pick-up</li>
        <li>Private events</li>
        <li>Celebrations</li>
      </ul>
      <Limousine />
    </section>
  );
}

function Limousine() {
  return (
    <svg className="services__limo" viewBox="0 0 400 110" role="img" aria-label="Luxury limousine" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <linearGradient id="limo-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b2620" />
          <stop offset="1" stopColor="#0b0a09" />
        </linearGradient>
        <linearGradient id="limo-glass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#d4a847" stopOpacity=".15" />
          <stop offset=".5" stopColor="#f3d98b" stopOpacity=".45" />
          <stop offset="1" stopColor="#d4a847" stopOpacity=".15" />
        </linearGradient>
      </defs>
      {/* road glow */}
      <ellipse cx="200" cy="96" rx="190" ry="6" fill="#d4a847" fillOpacity=".12" stroke="none" />
      {/* body */}
      <path d="M14 80 L14 64 Q16 56 30 54 L80 50 L104 34 Q110 30 120 30 L300 30 Q312 30 320 36 L338 50 L372 54 Q388 57 388 66 L388 80 Z" fill="url(#limo-body)" />
      {/* windows */}
      <path d="M110 48 L122 36 L188 36 L188 48 Z" fill="url(#limo-glass)" strokeWidth="1.2" />
      <path d="M194 36 L250 36 L250 48 L194 48 Z" fill="url(#limo-glass)" strokeWidth="1.2" />
      <path d="M256 36 L304 36 Q312 36 318 42 L324 48 L256 48 Z" fill="url(#limo-glass)" strokeWidth="1.2" />
      {/* trim line and doors */}
      <path d="M22 62 L380 62" strokeWidth="1" opacity=".6" />
      <path d="M190 50 L190 78 M252 50 L252 78" strokeWidth="1" opacity=".5" />
      {/* lights */}
      <path d="M380 62 L388 62 L388 70 L380 68 Z" fill="#f3d98b" stroke="none" />
      <path d="M14 64 L22 64 L22 70 L14 70 Z" fill="#F37021" stroke="none" />
      {/* wheels */}
      <circle cx="80" cy="82" r="13" fill="#0b0a09" />
      <circle cx="80" cy="82" r="5" />
      <circle cx="322" cy="82" r="13" fill="#0b0a09" />
      <circle cx="322" cy="82" r="5" />
    </svg>
  );
}
