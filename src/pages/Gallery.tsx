import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { MEDIA, type MediaKey } from '@/data/media';
import { useScrollLock, useSeo } from '@/hooks';
import { Photo } from '@/components/Photo';
import { PageHead, Reveal } from '@/components/ui';
import { cn } from '@/lib/format';

type Filter = 'all' | 'pizza' | 'kitchen' | 'table';

/** Photos without baked-in marketing text — those are used only as service illustrations. */
const ITEMS: { key: MediaKey; caption: string; group: Exclude<Filter, 'all'>; shape: 'tall' | 'wide' | 'square' }[] = [
  { key: 'pizza-hero', caption: 'From the wood fire', group: 'pizza', shape: 'wide' },
  { key: 'pizza-chef-portrait', caption: 'Our head pizzaiolo', group: 'kitchen', shape: 'tall' },
  { key: 'pizza-cheese-pull', caption: 'The first slice', group: 'pizza', shape: 'square' },
  { key: 'pizza-chef-basil', caption: 'Basil, after the bake', group: 'kitchen', shape: 'square' },
  { key: 'restaurant-interior', caption: 'Dinner service', group: 'table', shape: 'wide' },
  { key: 'pizza-pepperoni', caption: 'Pepperoni', group: 'pizza', shape: 'tall' },
  { key: 'fresh-ingredients', caption: 'Dough & ingredients', group: 'kitchen', shape: 'square' },
  { key: 'pizza-feast', caption: 'A table of pizzas', group: 'table', shape: 'wide' },
  { key: 'pizza-chef-oven', caption: 'Out of the oven', group: 'kitchen', shape: 'square' },
  { key: 'pizza-chicken-vegetables', caption: 'Chicken & grilled vegetables', group: 'pizza', shape: 'tall' },
  { key: 'pizza-slicing', caption: 'Sliced to share', group: 'pizza', shape: 'square' },
  { key: 'four-cheese', caption: 'Quattro formaggi', group: 'pizza', shape: 'tall' },
  { key: 'garlic-knots', caption: 'Garlic knots, hot from the oven', group: 'kitchen', shape: 'square' },
  { key: 'pizza-chef-cheese', caption: 'Topped by hand', group: 'kitchen', shape: 'wide' },
  { key: 'restaurant-feast', caption: 'Something for everyone', group: 'table', shape: 'square' },
  { key: 'pizza-delivery-door', caption: 'At your door', group: 'table', shape: 'square' },
  { key: 'store-corner-dusk', caption: 'Evening on the corner', group: 'table', shape: 'wide' },
];

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Everything' },
  { id: 'pizza', label: 'Pizza' },
  { id: 'kitchen', label: 'In the kitchen' },
  { id: 'table', label: 'At the table' },
];

export default function Gallery() {
  useSeo('Gallery', 'Inside PizzaHub: wood-fired pizzas, our pizzaioli at work and dinner service.');
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const items = ITEMS.filter((i) => filter === 'all' || i.group === filter);
  useScrollLock(open !== null);

  const step = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + items.length) % items.length)), [items.length]);

  useEffect(() => {
    if (open === null) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, step]);

  const current = open !== null ? items[open] : undefined;

  return (
    <>
      <PageHead eyebrow="Gallery" title={<>A look <em>inside.</em></>}>
        Wood-fired pizzas, the people who make them, and the tables they end up on.
      </PageHead>

      <div className="container section" style={{ paddingTop: 40 }}>
        <div className="menu-cats" role="group" aria-label="Filter photos" style={{ marginBottom: 32 }}>
          {FILTERS.map((f) => (
            <button key={f.id} type="button" className="chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>

        <ul className="masonry" aria-live="polite">
          {items.map((it, i) => (
            <Reveal as="li" key={it.key} className={cn('masonry__item', `masonry__item--${it.shape}`)} delay={(i % 3) * 70}>
              <button type="button" className="masonry__btn" onClick={() => setOpen(i)} aria-label={`View larger: ${it.caption}`}>
                <Photo name={it.key} sizes="(max-width: 760px) 100vw, (max-width: 1080px) 50vw, 33vw" priority={i < 2} />
                <span className="masonry__caption">{it.caption}</span>
              </button>
            </Reveal>
          ))}
        </ul>

        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 64 }}>
          <Link to="/menu" className="btn btn--primary btn--lg">
            Hungry now? Order <ArrowRight size={18} className="arrow" />
          </Link>
        </div>
      </div>

      {current && open !== null && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={current.caption} onClick={() => setOpen(null)}>
          <button ref={closeRef} type="button" className="icon-btn lightbox__close" onClick={() => setOpen(null)} aria-label="Close">
            <X size={20} />
          </button>
          <button
            type="button"
            className="icon-btn lightbox__nav"
            onClick={(e) => {
              e.stopPropagation();
              step(-1);
            }}
            aria-label="Previous photo"
          >
            <ArrowLeft size={20} />
          </button>
          <figure onClick={(e) => e.stopPropagation()}>
            <Photo key={current.key} name={current.key} sizes="90vw" focus="50% 50%" style={{ objectFit: 'contain' }} />
            <figcaption>
              <strong>{current.caption}</strong>
              <span>{MEDIA[current.key].alt}</span>
              <span className="num">
                {open + 1} / {items.length}
              </span>
            </figcaption>
          </figure>
          <button
            type="button"
            className="icon-btn lightbox__nav"
            onClick={(e) => {
              e.stopPropagation();
              step(1);
            }}
            aria-label="Next photo"
          >
            <ArrowRight size={20} />
          </button>
        </div>
      )}
    </>
  );
}
