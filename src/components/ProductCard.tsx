import { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Leaf, Plus } from 'lucide-react';
import type { Product } from '@/types';
import { DIETARY_LABEL } from '@/data/menu';
import { buildCartLine } from '@/lib/cart';
import { useCart } from '@/context/CartContext';
import { cn } from '@/lib/format';
import { Price } from './ui';
import { ProductImage } from './Photo';
import { useMenu } from '@/context/MenuContext';

function useQuickAdd(product: Product) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  const quickAdd = () => {
    add(buildCartLine(product));
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1400);
  };
  return { added, quickAdd };
}

function Dietary({ product }: { product: Product }) {
  const labels = product.tags.map((t) => DIETARY_LABEL[t]).filter(Boolean);
  if (!labels.length) return null;
  return (
    <span className="diet">
      <Leaf size={13} aria-hidden /> {labels.join(' · ')}
    </span>
  );
}

function AddButton({ product, added, onAdd }: { product: Product; added: boolean; onAdd: () => void }) {
  const soldOut = useMenu().isSoldOut(product.id);
  if (soldOut) return <span className="tag sold-out">Sold out</span>;
  return (
    <button
      type="button"
      className={cn('add-btn', added && 'is-added')}
      onClick={onAdd}
      aria-label={added ? `${product.name} added` : `Add ${product.name} to order`}
    >
      {added ? <Check size={18} /> : <Plus size={18} />}
    </button>
  );
}

export const ProductCard = memo(function ProductCard({ product, priority }: { product: Product; priority?: boolean }) {
  const { added, quickAdd } = useQuickAdd(product);
  const href = `/menu/${product.slug}`;
  return (
    <article className="p-card">
      <Link to={href} className="p-card__media img-reveal" tabIndex={-1} aria-hidden>
        <ProductImage product={product} priority={priority} sizes="(max-width: 760px) 50vw, (max-width: 1080px) 33vw, 25vw" />
        {product.badge && (
          <span className="p-card__tags">
            <span className={cn('tag', product.badge === "Chef's Choice" ? 'tag--olive' : product.badge === 'Popular' && 'tag--tomato')}>
              {product.badge}
            </span>
          </span>
        )}
      </Link>
      <div className="p-card__body">
        <h3>
          <Link to={href}>{product.name}</Link>
        </h3>
        <p>{product.description}</p>
        <div className="p-card__foot">
          <div style={{ display: 'grid', gap: 2 }}>
            <Price cents={product.price} />
            <Dietary product={product} />
          </div>
          <AddButton product={product} added={added} onAdd={quickAdd} />
        </div>
      </div>
    </article>
  );
});

export function ProductRow({ product }: { product: Product }) {
  const { added, quickAdd } = useQuickAdd(product);
  const href = `/menu/${product.slug}`;
  return (
    <article className="p-row">
      <Link to={href} tabIndex={-1} aria-hidden>
        <ProductImage product={product} sizes="104px" />
      </Link>
      <div>
        <h3>
          <Link to={href}>{product.name}</Link>
        </h3>
        <p>{product.description}</p>
        <Dietary product={product} />
      </div>
      <div className="p-row__end">
        <Price cents={product.price} />
        <AddButton product={product} added={added} onAdd={quickAdd} />
      </div>
    </article>
  );
}
