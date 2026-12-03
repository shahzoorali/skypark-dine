import Link from 'next/link';
import type { Menu, MenuItem } from '@/lib/menu';
import { itemPhoto, slugify } from '@/lib/photos';
import { itemModel } from '@/lib/models';
import { FoodIcon, categoryIcon } from '@/components/FoodIcons';
import { AddToCart } from '@/components/Ordering';

const DIET_LABEL: Record<MenuItem['diet'], string> = {
  veg: 'Vegetarian',
  nonveg: 'Non-vegetarian',
  egg: 'Contains egg',
  unknown: '',
};

function formatPrice(value: number): string {
  return value.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

export function MenuItemCard({
  item,
  source,
  arDemo,
  tableNo,
  section = '',
}: {
  item: MenuItem;
  source: Menu['source'];
  arDemo: boolean;
  tableNo?: string;
  section?: string;
}) {
  const photo = itemPhoto(item, source);
  // The 3D viewer itself lives on the dish page (a button can't sit inside a
  // link); the card just signals that one is there.
  const has3d = item.inStock && Boolean(itemModel(item, arDemo));

  const query = new URLSearchParams();
  if (tableNo) query.set('table', tableNo);
  if (arDemo) query.set('ar', 'demo');
  const href = `/dish/${slugify(item.name)}${query.size ? `?${query}` : ''}`;

  return (
    <div className="cardwrap">
    <Link href={href} className={`card${item.inStock ? '' : ' card--out'}`}>
      <div className="card__media">
        {/* Always underneath, so a broken PetPooja image link still shows something. */}
        <span className="card__placeholder" aria-hidden="true">
          <FoodIcon name={categoryIcon(section)} size={56} />
        </span>
        {photo ? (
          // Local shots are same-origin; PetPooja's fallback is a remote CDN
          // whose host we cannot confirm until a live payload shows it, so
          // next/image is not usable here yet.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="card__img"
            src={photo}
            alt=""
            loading="lazy"
            onError={event => { event.currentTarget.style.display = 'none'; }}
          />
        ) : null}
        {has3d ? <span className="card__3d">3D</span> : null}
      </div>

      <div className="card__body">
        <div className="card__toprow">
          <h3 className="card__name">{item.name}</h3>
          <span
            className={`diet diet--${item.diet}`}
            role="img"
            aria-label={DIET_LABEL[item.diet]}
          />
        </div>

        {item.description ? <p className="card__desc">{item.description}</p> : null}

        <div className="card__footer">
          <span className="price">
            {item.fromPrice ? <span className="price__from">From</span> : null}
            <span className="price__cur">₹</span>
            {formatPrice(item.price)}
          </span>
          {!item.inStock ? <span className="badge">Sold out</span> : null}
        </div>
      </div>
    </Link>
    <AddToCart table={tableNo} item={item} />
    </div>
  );
}
