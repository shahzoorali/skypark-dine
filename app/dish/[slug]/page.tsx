import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { findDish, relatedDishes } from '@/lib/dish';
import { itemPhoto, slugify } from '@/lib/photos';
import { itemModel } from '@/lib/models';
import { reviews, summarize } from '@/lib/reviews';
import type { GalleryMedia } from '@/content/dishes';
import { typicalIngredients } from '@/content/ingredients';
import { ALLERGEN_LABEL, dishAllergens } from '@/lib/allergens';
import { ALLERGEN_ICON, FoodIcon, categoryIcon, ingredientIcon } from '@/components/FoodIcons';
import { ArView } from '@/components/ArView';
import { DishGallery } from '@/components/DishGallery';
import { ReviewForm } from '@/components/ReviewForm';
import { AiWaiter } from '@/components/AiWaiter';
import { AddToCart } from '@/components/Ordering';
import { FavouriteButton, TrackView } from '@/components/Guest';
import { getMenu } from '@/lib/petpooja';
import { waiterDishes } from '@/lib/waiter';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ table?: string; ar?: string }>;
};

const DIET_LABEL = { veg: 'Vegetarian', nonveg: 'Non-vegetarian', egg: 'Contains egg', unknown: '' };
const SPICE_LABEL = ['Not spicy', 'Mild', 'Medium hot', 'Very hot'];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const dish = await findDish(slug).catch(() => undefined);
  return { title: dish ? `${dish.item.name} — SKYPARK CAFE` : 'Dish — SKYPARK CAFE' };
}

function price(value: number) {
  return value.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

function withTable(href: string, table?: string) {
  return table ? `${href}?table=${encodeURIComponent(table)}` : href;
}

export default async function DishPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { table, ar } = await searchParams;
  const dish = await findDish(slug, table);
  if (!dish) notFound();

  const { item, category, content, source } = dish;
  const photo = itemPhoto(item, source);
  const model = item.inStock ? itemModel(item, ar === 'demo') : undefined;
  const media: GalleryMedia[] = [
    ...(photo ? [{ type: 'photo' as const, src: photo, alt: item.name }] : []),
    ...(content.gallery ?? []),
  ];

  const [approved, related] = await Promise.all([
    reviews.listApproved(slug),
    relatedDishes(dish),
  ]);
  const rating = summarize(approved);
  const description = content.description ?? item.description;
  const ingredients = content.ingredients ?? typicalIngredients[slug];
  const ingredientsConfirmed = Boolean(content.ingredients);
  const allergens = dishAllergens(item, category.name, content.allergens);
  const menuHref = withTable(`/menu/${slugify(category.name)}`, table);

  return (
    <main className="app dish">
      <header className="dish__bar">
        <Link href={menuHref} className="dish__back" aria-label="Back to the menu">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 5 8 12l7 7" />
          </svg>
          Menu
        </Link>
        <span className="dish__crumb">{category.name}</span>
      </header>

      <DishGallery media={media} dishName={item.name} section={category.name} />

      <section className="dish__intro">
        <div className="dish__titlerow">
          <h1 className="dish__name">{item.name}</h1>
          <span className={`diet diet--${item.diet}`} role="img" aria-label={DIET_LABEL[item.diet]} />
          <FavouriteButton dishSlug={slug} dishName={item.name} />
        </div>
        <TrackView dishSlug={slug} />

        <div className="dish__meta">
          <span className="price dish__price">
            {item.fromPrice ? <span className="price__from">From</span> : null}
            <span className="price__cur">₹</span>
            {price(item.price)}
          </span>
          {rating ? (
            <a href="#reviews" className="dish__rating">
              <span aria-hidden="true">★</span> {rating.average.toFixed(1)}
              <span className="dish__rating-count">({rating.count})</span>
            </a>
          ) : null}
          {!item.inStock ? <span className="badge">Sold out</span> : null}
        </div>

        {description ? <p className="dish__desc">{description}</p> : null}

        {content.spice !== undefined || content.portion || content.prepMinutes ? (
          <ul className="dish__facts">
            {content.spice !== undefined ? (
              <li>
                <span className="dish__chillies" aria-hidden="true">
                  {content.spice ? '🌶'.repeat(content.spice) : '—'}
                </span>
                {SPICE_LABEL[content.spice]}
              </li>
            ) : null}
            {content.portion ? <li>{content.portion}</li> : null}
            {content.prepMinutes ? <li>About {content.prepMinutes} min</li> : null}
          </ul>
        ) : null}

        <AddToCart table={table} item={item} size="large" />

        {model ? <ArView src={model} dishName={item.name} variant="wide" /> : null}
      </section>

      {ingredients?.length ? (
        <section className="dish__section">
          <h2 className="dish__h2">{ingredientsConfirmed ? 'What’s in it' : 'Typical ingredients'}</h2>
          <ul className="tags tags--allergen">
            {ingredients.map(ingredient => <li key={ingredient}><FoodIcon name={ingredientIcon(ingredient)} size={28} />{ingredient}</li>)}
          </ul>
        </section>
      ) : null}

      {allergens.list.length ? (
        <section className="dish__section">
          <h2 className="dish__h2">{allergens.confirmed ? 'Allergens' : 'Typical allergens'}</h2>
          <ul className="tags tags--allergen">
            {allergens.list.map(allergen => <li key={allergen}><FoodIcon name={ALLERGEN_ICON[allergen]} size={28} />{ALLERGEN_LABEL[allergen]}</li>)}
          </ul>
        </section>
      ) : null}

      <section className="dish__section" id="reviews">
        <div className="dish__h2row">
          <h2 className="dish__h2">Reviews</h2>
          {rating ? (
            <span className="dish__h2aside">
              <span className="stars" aria-label={`${rating.average} out of 5`}>
                {'★'.repeat(Math.round(rating.average))}
                <span className="stars__off">{'★'.repeat(5 - Math.round(rating.average))}</span>
              </span>
              {rating.count} review{rating.count > 1 ? 's' : ''}
            </span>
          ) : null}
        </div>

        {approved.length === 0 ? (
          <p className="dish__note">No reviews yet. Tried it? Be the first to say how it was.</p>
        ) : (
          <ul className="reviews">
            {approved.slice(0, 10).map(review => (
              <li key={review.id} className="review">
                <div className="review__head">
                  <span className="review__name">{review.name}</span>
                  <span className="stars" aria-label={`${review.rating} out of 5`}>
                    {'★'.repeat(review.rating)}
                    <span className="stars__off">{'★'.repeat(5 - review.rating)}</span>
                  </span>
                </div>
                <p className="review__text">{review.text}</p>
                <time className="review__date" dateTime={review.createdAt}>
                  {new Date(review.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </time>
              </li>
            ))}
          </ul>
        )}

        <ReviewForm dishSlug={slug} dishName={item.name} />
      </section>

      {related.length ? (
        <section className="dish__section">
          <h2 className="dish__h2">{content.pairsWith?.length ? 'Goes well with' : `More ${category.name}`}</h2>
          <ul className="related">
            {related.map(other => {
              const otherPhoto = itemPhoto(other, source);
              return (
                <li key={other.id}>
                  <Link href={withTable(`/dish/${slugify(other.name)}`, table)} className="related__card">
                    <span className="related__media">
                      {otherPhoto ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={otherPhoto} alt="" loading="lazy" />
                      ) : (
                        <span className="card__placeholder"><FoodIcon name={categoryIcon(category.name)} size={44} /></span>
                      )}
                    </span>
                    <span className="related__name">{other.name}</span>
                    <span className="related__price">₹{price(other.price)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <AiWaiter
        dishes={waiterDishes(await getMenu({ tableNo: table }))}
        dishSlug={slug}
        dishName={item.name}
        table={table}
      />
    </main>
  );
}
