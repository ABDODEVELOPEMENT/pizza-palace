import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Heart, Leaf, ShoppingBag } from 'lucide-react';
import type { CrustOption, SizeOption, Topping } from '@/types';
import { CATEGORIES, CRUSTS, DIETARY_LABEL, SIZES, TOPPINGS } from '@/data/menu';
import { useMenu } from '@/context/MenuContext';
import { buildCartLine, DEFAULT_CRUST, DEFAULT_SIZE, unitPrice } from '@/lib/cart';
import { cn, formatPrice } from '@/lib/format';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { useLocalStorage, useSeo } from '@/hooks';
import { ProductCard } from '@/components/ProductCard';
import { Crumbs, Stepper, RouteSkeleton } from '@/components/ui';
import { MEDIA, mediaSrc } from '@/data/media';
import { Photo } from '@/components/Photo';
import NotFound from './NotFound';

export default function Product() {
  const { slug = '' } = useParams();
  const { getProduct, ready } = useMenu();
  const product = getProduct(slug);
  useSeo(product?.name ?? (ready ? 'Not found' : 'Menu'), product?.description);
  // Items added in the dashboard arrive with the live menu, so wait for it before saying 404.
  if (!product) return ready ? <NotFound /> : <RouteSkeleton />;
  // Keyed so option state resets when moving between products.
  return <ProductView key={product.slug} slug={product.slug} />;
}

function ProductView({ slug }: { slug: string }) {
  const { getProduct, products: PRODUCTS, isSoldOut } = useMenu();
  const product = getProduct(slug)!;
  const { add } = useCart();
  const { notify } = useToast();
  // New photography first; legacy assets only for products that have no new photo yet.
  const photos = product.photos;
  const images = photos ? photos.map((p) => mediaSrc(p, 800)) : (product.gallery ?? [product.image]);
  const [img, setImg] = useState(0);
  const [size, setSize] = useState<SizeOption>(DEFAULT_SIZE);
  const [crust, setCrust] = useState<CrustOption>(DEFAULT_CRUST);
  const [toppings, setToppings] = useState<Topping[]>([]);
  const [note, setNote] = useState('');
  const [qty, setQty] = useState(1);
  const [favs, setFavs] = useLocalStorage<string[]>('pizza-palace:favorites', []);
  const isFav = favs.includes(product.id);
  const soldOut = isSoldOut(product.id);

  const config = product.customizable ? { size, crust, toppings } : undefined;
  const price = unitPrice(product, config);
  const category = CATEGORIES.find((c) => c.id === product.category)!;
  const dietary = product.tags.map((t) => DIETARY_LABEL[t]).filter(Boolean);
  const related = useMemo(
    () => PRODUCTS.filter((p) => p.id !== product.id && p.category === product.category).slice(0, 4),
    [PRODUCTS, product],
  );

  const toggleTopping = (t: Topping) =>
    setToppings((cur) => (cur.some((x) => x.id === t.id) ? cur.filter((x) => x.id !== t.id) : [...cur, t]));

  const addToOrder = () => {
    add(buildCartLine(product, qty, config, note), { reveal: true });
    setNote('');
  };

  return (
    <>
      <div className="container pdp">
        <div className="pdp__gallery">
          <div className="pdp__stage">
            {photos ? (
              <Photo key={photos[img]} name={photos[img]!} priority sizes="(max-width: 960px) 100vw, 50vw" />
            ) : (
              <img key={images[img]} src={images[img]} alt={product.name} />
            )}
            {product.badge && (
              <span className="p-card__tags">
                <span className={cn('tag', product.badge === "Chef's Choice" ? 'tag--olive' : 'tag--tomato')}>{product.badge}</span>
              </span>
            )}
          </div>
          {images.length > 1 && (
            <div className="pdp__thumbs" role="group" aria-label="Product images">
              {images.map((src, i) => (
                <button key={src} type="button" aria-current={i === img} aria-label={`Show image ${i + 1}`} onClick={() => setImg(i)}>
                  <img src={src} alt="" loading="lazy" style={photos ? { objectPosition: MEDIA[photos[i]!].focus } : undefined} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="pdp__info">
          <Crumbs items={[{ to: '/menu', label: 'Menu' }, { to: `/menu?category=${category.id}`, label: category.label }, { label: product.name }]} />
          <div className="pdp__title">
            <h1>{product.name}</h1>
            <button
              type="button"
              className={cn('icon-btn', isFav && 'is-active')}
              aria-pressed={isFav}
              aria-label={isFav ? 'Remove from favourites' : 'Save to favourites'}
              onClick={() => {
                setFavs((f) => (isFav ? f.filter((x) => x !== product.id) : [...f, product.id]));
                notify(isFav ? 'Removed from favourites' : 'Saved to favourites');
              }}
            >
              <Heart size={18} fill={isFav ? 'currentColor' : 'none'} />
            </button>
          </div>
          <p className="lede">{product.longDescription ?? product.description}</p>
          {dietary.length > 0 && (
            <span className="diet">
              <Leaf size={14} aria-hidden /> {dietary.join(' · ')}
            </span>
          )}

          {product.customizable && (
            <>
              <fieldset className="pdp__group">
                <legend>Size</legend>
                <div className="pdp__options pdp__options--4" role="radiogroup" aria-label="Size">
                  {SIZES.map((s) => (
                    <button key={s.id} type="button" role="radio" className="option" aria-checked={size.id === s.id} onClick={() => setSize(s)}>
                      <strong>{s.label}</strong>
                      <span>
                        {s.inches}&quot; · {formatPrice(product.price + s.delta)}
                      </span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="pdp__group">
                <legend>Crust</legend>
                <div className="pdp__options pdp__options--4" role="radiogroup" aria-label="Crust">
                  {CRUSTS.map((c) => (
                    <button key={c.id} type="button" role="radio" className="option" aria-checked={crust.id === c.id} onClick={() => setCrust(c)}>
                      <strong>{c.label}</strong>
                      <span>{c.price ? `+${formatPrice(c.price)}` : 'Included'}</span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="pdp__group">
                <legend>
                  Extra toppings <small className="muted">optional</small>
                </legend>
                <div className="pdp__toppings">
                  {TOPPINGS.map((t) => (
                    <label key={t.id} className="check">
                      <input type="checkbox" checked={toppings.some((x) => x.id === t.id)} onChange={() => toggleTopping(t)} />
                      <span>{t.label}</span>
                      <span className="num muted">+{formatPrice(t.price)}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </>
          )}

          <div className="field pdp__group">
            <label className="label" htmlFor="pdp-note">
              Special instructions <small>optional</small>
            </label>
            <textarea
              id="pdp-note"
              className="textarea"
              rows={2}
              maxLength={140}
              placeholder="E.g. well done, cut in squares, no oregano"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              style={{ minHeight: 76 }}
            />
            <span className="hint num" aria-live="polite">
              {note.length}/140
            </span>
          </div>

          <div className="pdp__buy">
            <Stepper value={qty} onChange={setQty} />
            <button type="button" className="btn btn--primary btn--lg" onClick={addToOrder} disabled={soldOut}>
              <ShoppingBag size={18} /> {soldOut ? 'Sold out today' : 'Add to order'}
              <span className="pdp__buy-price num" aria-live="polite">
                {formatPrice(price * qty)}
              </span>
            </button>
          </div>

          <dl className="pdp__facts">
            <div>
              <dt>What&apos;s in it</dt>
              <dd>{product.ingredients.join(', ')}</dd>
            </div>
            {product.calories && (
              <div>
                <dt>Energy</dt>
                <dd>About {product.calories} kcal per slice (medium)</dd>
              </div>
            )}
            <div>
              <dt>Allergens</dt>
              <dd>Please call the restaurant about allergies before ordering.</dd>
            </div>
          </dl>
        </div>
      </div>

      {related.length > 0 && (
        <section className="section container" aria-labelledby="related-title" style={{ paddingTop: 0 }}>
          <div className="section-head">
            <h2 id="related-title" className="display" style={{ fontSize: 'var(--fs-2xl)' }}>
              You might also <em>like</em>
            </h2>
          </div>
          <div className="grid-products">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
