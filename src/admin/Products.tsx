import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus } from 'lucide-react';
import { CATEGORIES } from '@/data/menu';
import { formatPrice, cn } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import { api, useApi, type AdminProduct } from './api';
import { LoadError } from './ui';

function Toggle({ product, onChange }: { product: AdminProduct; onChange: (p: AdminProduct) => void }) {
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);
  const flip = async () => {
    setBusy(true);
    const next = !product.available;
    try {
      await api(`/admin/products/${product.id}`, { method: 'PATCH', body: JSON.stringify({ available: next }) });
      onChange({ ...product, available: next });
      notify(`${product.name} is ${next ? 'back on the menu' : 'marked sold out'}`);
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      role="switch"
      aria-checked={product.available}
      aria-label={`${product.name} available`}
      className={cn('switch', product.available && 'is-on')}
      onClick={flip}
      disabled={busy}
    >
      <span className="switch__knob" />
      <span className="switch__text">{product.available ? 'Available' : 'Sold out'}</span>
    </button>
  );
}

export default function Products() {
  const { data, error, reload, setData } = useApi<{ products: AdminProduct[] }>('/admin/products');
  if (error && !data) return <LoadError message={error} onRetry={() => reload()} />;
  const products = data?.products ?? [];
  const soldOut = products.filter((p) => !p.available).length;

  const update = (p: AdminProduct) => setData({ products: products.map((x) => (x.id === p.id ? p : x)) });

  return (
    <>
      <div className="a-head">
        <div>
          <p className="a-head__eyebrow">Menu</p>
          <h1>
            {products.length} items{soldOut ? ` · ${soldOut} sold out` : ''}
          </h1>
        </div>
        <Link to="/admin/products/new" className="a-btn a-btn--primary">
          <Plus size={15} /> Add item
        </Link>
      </div>
      <p className="a-intro">
        Add, edit or remove items — changes appear on the website straight away. Mark an item sold out and guests see
        “Sold out” instead of the add button until you switch it back.
      </p>

      {CATEGORIES.map((c) => {
        const items = products.filter((p) => p.category === c.id);
        if (!items.length) return null;
        return (
          <section key={c.id} className="a-card a-card--flush" aria-labelledby={`cat-${c.id}`} style={{ marginBottom: 20 }}>
            <div className="a-card__head a-card__head--pad">
              <h2 id={`cat-${c.id}`}>{c.label}</h2>
              <span className="a-card__meta">{items.length} items</span>
            </div>
            <ul className="menu-admin">
              {items.map((p) => (
                <li key={p.id} className={cn(!p.available && 'is-off')}>
                  <img src={p.image} alt="" loading="lazy" width={56} height={56} />
                  <div>
                    <strong>{p.name}</strong>
                    <a className="a-sub a-link" href={`/menu/${p.slug}`} target="_blank" rel="noreferrer">
                      View on site
                    </a>
                  </div>
                  <span className="num">{formatPrice(p.price)}</span>
                  <Toggle product={p} onChange={update} />
                  <Link to={`/admin/products/${p.id}`} className="a-btn a-btn--sm" aria-label={`Edit ${p.name}`}>
                    <Pencil size={13} /> Edit
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
