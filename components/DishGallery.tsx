'use client';

import { FoodIcon, categoryIcon } from '@/components/FoodIcons';
import { useRef, useState } from 'react';
import type { GalleryMedia } from '@/content/dishes';

/**
 * Swipeable photo/video strip. Native scroll-snap does the swiping (no JS
 * gesture code); the dots follow the scroll and can be tapped to jump.
 */
export function DishGallery({ media, dishName, section = '' }: { media: GalleryMedia[]; dishName: string; section?: string }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  if (media.length === 0) {
    return (
      <div className="dish-gallery dish-gallery--empty" aria-hidden="true">
        <span className="card__placeholder"><FoodIcon name={categoryIcon(section)} size={120} /></span>
      </div>
    );
  }

  function onScroll() {
    const track = trackRef.current;
    if (!track) return;
    const next = Math.round(track.scrollLeft / track.clientWidth);
    if (next !== index) {
      setIndex(next);
      // Never keep playing a clip the guest has swiped away from.
      track.querySelectorAll('video').forEach(video => video.pause());
    }
  }

  function goTo(i: number) {
    const track = trackRef.current;
    track?.scrollTo({ left: i * track.clientWidth, behavior: 'smooth' });
  }

  return (
    <div className="dish-gallery">
      <div
        className="dish-gallery__track"
        ref={trackRef}
        onScroll={onScroll}
        role="region"
        aria-roledescription="carousel"
        aria-label={`Photos of ${dishName}`}
      >
        {media.map((entry, i) => (
          <figure
            key={entry.src}
            className="dish-gallery__slide"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${media.length}`}
          >
            {entry.type === 'video' ? (
              <video
                src={entry.src}
                poster={entry.poster}
                controls
                playsInline
                muted
                preload="metadata"
                aria-label={entry.alt}
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={entry.src} alt={entry.alt} loading={i === 0 ? 'eager' : 'lazy'} />
            )}
          </figure>
        ))}
      </div>

      {media.length > 1 ? (
        <div className="dish-gallery__dots">
          {media.map((entry, i) => (
            <button
              key={entry.src}
              type="button"
              className="dish-gallery__dot"
              aria-current={i === index}
              aria-label={`Show ${entry.type} ${i + 1}`}
              onClick={() => goTo(i)}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
