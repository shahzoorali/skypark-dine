/** The SKYPARK brush wordmark, for brand labels. alt="Skypark" keeps headings readable. */
export function Wordmark({ height = 22, tone = 'orange', className = '' }: { height?: number; tone?: 'orange' | 'cream'; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={tone === 'cream' ? '/brand/skypark-logo-cream.png' : '/brand/skypark-logo.png'}
      alt="Skypark"
      height={height}
      width={Math.round(height * (1000 / 344))}
      className={`wordmark ${className}`}
      decoding="async"
    />
  );
}
