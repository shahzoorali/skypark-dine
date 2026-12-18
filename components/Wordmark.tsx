/** The SKYPARK brush wordmark, for brand labels. alt="Skypark" keeps headings readable. */
export function Wordmark({ height = 22, tone = 'orange', className = '' }: { height?: number; tone?: 'orange' | 'cream'; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={tone === 'cream' ? '/brand/skypark-wordmark-white.svg' : '/brand/skypark-wordmark.svg'}
      alt="Skypark"
      height={height}
      width={Math.round(height * (897 / 200))}
      className={`wordmark ${className}`}
      decoding="async"
    />
  );
}
