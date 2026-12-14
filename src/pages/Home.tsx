import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Clock, MapPin, Phone } from 'lucide-react';
import { useMenu } from '@/context/MenuContext';
import { CONCEPT_NOTE, INGREDIENT_NOTES, REVIEWS } from '@/data/site';
import { useSettings } from '@/context/SettingsContext';
import { directionsUrl, hoursSummary, telHref } from '@/lib/settings';
import type { MediaKey } from '@/data/media';
import { buildCartLine } from '@/lib/cart';
import { useCart } from '@/context/CartContext';
import { useSeo } from '@/hooks';
import { ProductCard } from '@/components/ProductCard';
import { Photo, ProductImage } from '@/components/Photo';
import { Eyebrow, Marquee, Price, Reveal, RotatingBadge } from '@/components/ui';
import type { Product } from '@/types';

const FEATURED_SLUGS = ['pepperoni', 'margherita', 'bbq-chicken', 'supreme'];

const CRAFT = [
  { n: '01', title: 'Forty-eight hours', text: 'The dough rests for two days before it meets the fire. Patience is the main ingredient.' },
  { n: '02', title: 'Short ingredient lists', text: 'Tomatoes, mozzarella, basil, olive oil. When there is little on top, every part has to be good.' },
  { n: '03', title: 'A real wood fire', text: 'Baked on the floor of a wood-fired oven for a crisp base, a soft centre and a charred, airy rim.' },
];

/** Services — each tile is a different composition, not a grid of identical cards. */
const SERVICES: { key: string; title: string; text: string; photo: MediaKey; to: string; cta: string }[] = [
  {
    key: 'delivery',
    title: 'Fast delivery',
    text: 'Hot to your door in about 35 minutes from the kitchen nearest you.',
    photo: 'service-delivery',
    to: '/menu',
    cta: 'Order for delivery',
  },
  {
    key: 'takeaway',
    title: 'Takeaway',
    text: 'Order ahead and collect at the counter in around 20 minutes.',
    photo: 'service-takeaway',
    to: '/locations',
    cta: 'Find a counter',
  },
  {
    key: 'online',
    title: 'Order online',
    text: 'Build your pizza — size, crust, toppings — in a few taps.',
    photo: 'service-online',
    to: '/menu',
    cta: 'Start an order',
  },
  {
    key: 'dine-in',
    title: 'Dine in',
    text: 'Pull up a chair. Pizzas go from the fire to your table in minutes.',
    photo: 'restaurant-interior',
    to: '/locations',
    cta: 'Visit us',
  },
  {
    key: 'fresh',
    title: 'Made fresh, to order',
    text: 'Every pizza is stretched and topped by hand when you order it.',
    photo: 'pizza-chef-cheese',
    to: '/about',
    cta: 'How we work',
  },
];

function BestSellerRow({ product, rank }: { product: Product; rank: number }) {
  const { add } = useCart();
  return (
    <Reveal as="li" className="best" delay={rank * 90}>
      <span className="best__rank" aria-hidden>
        {String(rank).padStart(2, '0')}
      </span>
      <Link to={`/menu/${product.slug}`} className="best__img img-reveal" tabIndex={-1} aria-hidden>
        <ProductImage product={product} sizes="(max-width: 960px) 120px, 180px" />
      </Link>
      <div className="best__body">
        <h3>
          <Link to={`/menu/${product.slug}`}>{product.name}</Link>
        </h3>
        <p>{product.description}</p>
      </div>
      <Price cents={product.price} />
      <button type="button" className="btn btn--light" onClick={() => add(buildCartLine(product))}>
        Add to order
      </button>
    </Reveal>
  );
}

export default function Home() {
  const menu = useMenu();
  // Featured: the chosen classics if they're still on the menu, topped up with other pizzas.
  const FEATURED = [
    ...FEATURED_SLUGS.map((s) => menu.getProduct(s)).filter((p): p is Product => !!p),
    ...menu.products.filter((p) => p.category === 'pizzas' && !FEATURED_SLUGS.includes(p.slug)),
  ].slice(0, 4);
  const BEST_SELLERS = menu.products.filter((p) => p.badge === 'Popular').slice(0, 3);
  useSeo('', 'Slow-fermented, wood-fired pizza in Manhattan, Brooklyn and Queens. Order for delivery, takeaway or dine in.');
  const { branches, hours, contact, delivery } = useSettings();
  const main = branches[0];

  return (
    <>
      {/* ---------------------------------------------------------------- Hero */}
      <section className="hero-cine on-ink" aria-labelledby="hero-title">
        <div className="hero-cine__media">
          <Photo name="pizza-hero" priority sizes="100vw" />
        </div>
        <div className="container hero-cine__inner">
          <div className="hero__content">
            <Eyebrow>Wood-fired in New York</Eyebrow>
            <h1 id="hero-title" className="hero__title">
              Fire, flour <em>&amp;&nbsp;patience.</em>
            </h1>
            <p className="lede">
              Forty-eight hour dough, San Marzano tomatoes and a roaring wood fire. Pizza the slow way — at your door in
              about thirty-five minutes.
            </p>
            <div className="hero__actions">
              <Link to="/menu" className="btn btn--primary btn--lg">
                Order Now <ArrowRight size={18} className="arrow" />
              </Link>
              <Link to="/menu" className="btn btn--ghost btn--lg">
                Explore Menu
              </Link>
            </div>
            <dl className="hero__facts">
              <div>
                <dt>Dough</dt>
                <dd>48-hour ferment</dd>
              </div>
              <div>
                <dt>Delivery</dt>
                <dd>{delivery.enabled ? `~${delivery.etaMinutes} minutes` : 'Pickup only'}</dd>
              </div>
              <div>
                <dt>Kitchens</dt>
                <dd>{branches.length}</dd>
              </div>
            </dl>
          </div>
          <RotatingBadge text="Baked to order · Hot from the fire · ">
            <ArrowRight size={22} />
          </RotatingBadge>
        </div>
        <Marquee items={['Forty-eight hour dough', 'San Marzano tomatoes', 'Fresh mozzarella', 'Wood-fired', 'Delivery · Takeaway · Dine in']} />
      </section>

      {/* ------------------------------------------------------------ Featured */}
      <section className="section container" aria-labelledby="featured-title">
        <div className="section-head">
          <div>
            <Eyebrow>The menu</Eyebrow>
            <h2 id="featured-title" className="display">
              Classics, <em>done properly.</em>
            </h2>
          </div>
          <Link to="/menu" className="link">
            See the full menu <ArrowRight size={16} />
          </Link>
        </div>
        <div className="grid-products">
          {FEATURED.map((p, i) => (
            <Reveal key={p.id} delay={i * 80}>
              <ProductCard product={p} />
            </Reveal>
          ))}
        </div>
      </section>

      {/* --------------------------------------------------------------- Story */}
      <section className="on-cream section" aria-labelledby="story-title">
        <div className="container story-split">
          <Reveal className="story-split__media">
            <div className="story-stack">
              <div className="story-stack__main img-reveal">
                <Photo name="pizza-chef-portrait" sizes="(max-width: 960px) 100vw, 45vw" />
              </div>
              <div className="story-stack__inset img-reveal">
                <Photo name="pizza-chef-oven" sizes="(max-width: 960px) 50vw, 22vw" />
              </div>
            </div>
            <blockquote className="pull">
              “If the dough isn&apos;t ready, the pizza isn&apos;t ready. We don&apos;t rush it.”
              <footer>— Antonio Russo, founder</footer>
            </blockquote>
          </Reveal>
          <div className="story-split__copy">
            <Eyebrow>Our craft</Eyebrow>
            <h2 id="story-title" className="display">
              Small kitchen habits, <em>kept on purpose.</em>
            </h2>
            <p className="lede">
              PizzaHub began as a family kitchen with one oven. We have grown to three, but we still make every
              dough ball by hand and bake every pizza to order.
            </p>
            <ol className="craft craft--text">
              {CRAFT.map((c, i) => (
                <Reveal as="li" key={c.n} delay={i * 100}>
                  <span className="craft__n">{c.n}</span>
                  <div>
                    <h3>{c.title}</h3>
                    <p>{c.text}</p>
                  </div>
                </Reveal>
              ))}
            </ol>
            <Link to="/about" className="link">
              Meet the chefs <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Services */}
      <section className="section container" aria-labelledby="services-title">
        <div className="section-head">
          <div>
            <Eyebrow>However you like it</Eyebrow>
            <h2 id="services-title" className="display">
              Delivered, collected <em>or at our table.</em>
            </h2>
          </div>
        </div>
        <ul className="services">
          {SERVICES.map((s, i) => (
            <Reveal as="li" key={s.key} className={`service service--${s.key}`} delay={(i % 3) * 80}>
              <Link to={s.to} className="service__link">
                <div className="service__media">
                  <Photo name={s.photo} sizes={i === 0 ? '(max-width: 760px) 100vw, 60vw' : '(max-width: 760px) 100vw, 30vw'} />
                </div>
                <div className="service__body">
                  <span className="service__n">0{i + 1}</span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                  <span className="service__cta">
                    {s.cta} <ArrowUpRight size={16} />
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </ul>
      </section>

      {/* -------------------------------------------------------- Best sellers */}
      <section className="on-ink section" aria-labelledby="best-title">
        <div className="container">
          <div className="section-head">
            <div>
              <Eyebrow>Most ordered</Eyebrow>
              <h2 id="best-title" className="display">
                The ones people <em>come back for.</em>
              </h2>
            </div>
            <Link to="/menu" className="btn btn--ghost">
              Order online <ArrowRight size={16} className="arrow" />
            </Link>
          </div>
          <ol className="best-list">
            {BEST_SELLERS.map((p, i) => (
              <BestSellerRow key={p.id} product={p} rank={i + 1} />
            ))}
          </ol>
        </div>
      </section>

      {/* --------------------------------------------------------- Ingredients */}
      <section className="ingredients-band" aria-labelledby="ingredients-title">
        <Reveal className="ingredients-band__media img-reveal">
          <Photo name="fresh-ingredients" sizes="(max-width: 960px) 100vw, 55vw" />
        </Reveal>
        <div className="ingredients-band__copy">
          <Eyebrow>What goes on top</Eyebrow>
          <h2 id="ingredients-title" className="display">
            Fewer things, <em>better things.</em>
          </h2>
          <dl className="ingredient-list">
            {INGREDIENT_NOTES.map((n, i) => (
              <Reveal key={n.name} delay={i * 80}>
                <dt>{n.name}</dt>
                <dd>{n.text}</dd>
              </Reveal>
            ))}
          </dl>
        </div>
      </section>

      {/* ------------------------------------------------------ Gallery teaser */}
      <section className="section container" aria-labelledby="gallery-title">
        <div className="section-head">
          <div>
            <Eyebrow>From the kitchen</Eyebrow>
            <h2 id="gallery-title" className="display">
              A look <em>inside.</em>
            </h2>
          </div>
          <Link to="/gallery" className="link">
            Open the gallery <ArrowRight size={16} />
          </Link>
        </div>
        <div className="teaser">
          {(['pizza-cheese-pull', 'pizza-delivery-door', 'restaurant-feast'] as MediaKey[]).map((k, i) => (
            <Reveal key={k} className={`teaser__item teaser__item--${i}`} delay={i * 70}>
              <Link to="/gallery" className="img-reveal" aria-label="Open the gallery">
                <Photo name={k} sizes="(max-width: 760px) 50vw, 30vw" />
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* -------------------------------------------------------- Testimonials */}
      <section className="on-cream section" aria-labelledby="reviews-title">
        <div className="container">
          <div className="section-head">
            <div>
              <Eyebrow>Guest notes</Eyebrow>
              <h2 id="reviews-title" className="display">
                Said at the <em>table.</em>
              </h2>
            </div>
            <Link to="/reviews" className="link">
              All reviews <ArrowRight size={16} />
            </Link>
          </div>
          <div className="quotes">
            {REVIEWS.slice(0, 3).map((r, i) => (
              <Reveal as="figure" key={r.id} className="quote-card" delay={i * 90}>
                <blockquote>“{r.text}”</blockquote>
                <figcaption>
                  {r.avatar && <img src={r.avatar} alt="" loading="lazy" width={40} height={40} />}
                  <span>{r.name}</span>
                </figcaption>
              </Reveal>
            ))}
          </div>
          <p className="concept-note">{CONCEPT_NOTE}</p>
        </div>
      </section>

      {/* --------------------------------------------------------------- Visit */}
      <section className="section container visit" aria-labelledby="visit-title">
        <Reveal className="visit__media img-reveal">
          <Photo name="store-manhattan" sizes="(max-width: 960px) 100vw, 55vw" />
        </Reveal>
        <div className="visit__copy">
          <Eyebrow>Visit us</Eyebrow>
          <h2 id="visit-title" className="display">
            Come by the <em>flagship.</em>
          </h2>
          <ul className="visit__facts">
            <li>
              <MapPin size={18} aria-hidden />
              <span>
                {main?.street}
                <br />
                {main?.city}
              </span>
            </li>
            <li>
              <Clock size={18} aria-hidden />
              <span>
                {hoursSummary(hours).map((h) => (
                  <span key={h.days} className="visit__hour">
                    <b>{h.days}</b> {h.time}
                  </span>
                ))}
              </span>
            </li>
            <li>
              <Phone size={18} aria-hidden />
              <a href={telHref(contact.phone)}>{contact.phone}</a>
            </li>
          </ul>
          <div className="hero__actions">
            <a href={main ? directionsUrl(main) : '/locations'} target="_blank" rel="noreferrer" className="btn btn--dark">
              Get directions <ArrowRight size={16} className="arrow" />
            </a>
            <Link to="/locations" className="btn btn--ghost">
              {branches.length > 1 ? `All ${branches.length} locations` : 'Map & hours'}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
