import { useDeferredValue, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import type { CategoryId, ProductTag } from '@/types';
import { useMenu } from '@/context/MenuContext';
import { useSeo } from '@/hooks';
import { ProductCard } from '@/components/ProductCard';
import { PageHead, Reveal } from '@/components/ui';

/** Filters are derived from tags that exist in the data. */
const FILTER_LABELS: Partial<Record<ProductTag, string>> = { popular: 'Popular', veggie: 'Vegetarian', new: 'New' };
const FILTER_TAGS = Object.keys(FILTER_LABELS) as ProductTag[];

export default function Menu() {
  useSeo('Menu', 'Wood-fired pizzas, sides and sharing specials. Choose your size, crust and toppings and order online.');
  const { products: PRODUCTS, categories: MENU_CATEGORIES } = useMenu();
  const FILTERS = FILTER_TAGS.filter((t) => PRODUCTS.some((p) => p.tags.includes(t)));
  const [params, setParams] = useSearchParams();
  const category = params.get('category') as CategoryId | null;
  const tag = params.get('tag') as ProductTag | null;
  const [query, setQuery] = useState('');
  const q = useDeferredValue(query.trim().toLowerCase());

  const update = (key: 'category' | 'tag', value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const matches = useMemo(
    () =>
      PRODUCTS.filter((p) => !tag || p.tags.includes(tag)).filter(
        (p) => !q || `${p.name} ${p.description} ${p.ingredients.join(' ')}`.toLowerCase().includes(q),
      ),
    [PRODUCTS, tag, q],
  );

  const sections = MENU_CATEGORIES.filter((c) => !category || c.id === category)
    .map((c) => ({ ...c, items: matches.filter((p) => p.category === c.id) }))
    .filter((s) => s.items.length > 0);

  const reset = () => {
    setQuery('');
    setParams({}, { replace: true });
  };

  return (
    <>
      <PageHead eyebrow="Order for delivery or pickup" title={<>The <em>menu</em></>}>
        Every pizza is stretched by hand and baked to order. Pick a size, choose your crust, add what you like.
      </PageHead>

      <div className="menu-bar">
        <div className="container menu-bar__inner">
          <nav className="menu-cats" aria-label="Menu categories">
            <button type="button" className="chip" aria-pressed={!category} onClick={() => update('category', null)}>
              Everything
            </button>
            {MENU_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className="chip"
                aria-pressed={category === c.id}
                onClick={() => update('category', category === c.id ? null : c.id)}
              >
                {c.label}
              </button>
            ))}
          </nav>
          <div className="menu-tools">
            <div className="menu-filters" role="group" aria-label="Filter">
              {FILTERS.map((t) => (
                <button
                  key={t}
                  type="button"
                  className="chip"
                  aria-pressed={tag === t}
                  onClick={() => update('tag', tag === t ? null : t)}
                >
                  {FILTER_LABELS[t]}
                </button>
              ))}
            </div>
            <div className="search">
              <Search size={17} aria-hidden />
              <label htmlFor="menu-q" className="sr-only">
                Search the menu
              </label>
              <input
                id="menu-q"
                type="search"
                className="input"
                placeholder="Search pizzas, toppings…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="container" aria-live="polite">
        {sections.length === 0 ? (
          <div className="empty">
            <h2>Nothing matches that.</h2>
            <p>Try a different word, or clear the filters to see the whole menu.</p>
            <button type="button" className="btn btn--dark" onClick={reset}>
              <X size={16} /> Clear filters
            </button>
          </div>
        ) : (
          sections.map((s) => (
            <section key={s.id} id={s.id} className="menu-section" aria-labelledby={`h-${s.id}`}>
              <div className="menu-section__head">
                <h2 id={`h-${s.id}`}>{s.label}</h2>
                <span className="muted num">
                  {s.items.length} {s.items.length === 1 ? 'item' : 'items'}
                </span>
              </div>
              <div className="grid-products">
                {s.items.map((p, i) => (
                  <Reveal key={p.id} delay={(i % 4) * 70}>
                    <ProductCard product={p} priority={i < 4 && s.id === sections[0]!.id} />
                  </Reveal>
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </>
  );
}
