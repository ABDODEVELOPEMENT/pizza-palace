import { Link } from 'react-router-dom';
import { ArrowRight, Trash2 } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatPrice } from '@/lib/format';
import { useSeo } from '@/hooks';
import { FreeDeliveryMeter, FulfilmentToggle, OrderLines, OrderTotals, PromoField } from '@/components/OrderParts';
import { PageHead } from '@/components/ui';

export default function Cart() {
  useSeo('Your order', 'Review your PizzaHub order before checkout.');
  const cart = useCart();

  if (cart.lines.length === 0) {
    return (
      <>
        <PageHead eyebrow="Your order" title={<>Nothing <em>yet.</em></>} />
        <div className="container empty">
          <p>Your order is empty. Every pizza is baked to order — pick one and we&apos;ll fire up the oven.</p>
          <Link to="/menu" className="btn btn--primary btn--lg">
            Browse the menu <ArrowRight size={18} className="arrow" />
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHead eyebrow="Step 1 of 2" title={<>Your <em>order</em></>} />
      <div className="container checkout-grid section" style={{ paddingTop: 48 }}>
        <div>
          <OrderLines lines={cart.lines} />
          <div className="cart-actions">
            <Link to="/menu" className="link">
              ← Keep browsing
            </Link>
            <button type="button" className="btn btn--ghost btn--sm" onClick={cart.clear}>
              <Trash2 size={15} /> Empty order
            </button>
          </div>
        </div>

        <aside className="summary" aria-labelledby="summary-title">
          <h2 id="summary-title">Summary</h2>
          <FulfilmentToggle />
          <PromoField />
          <FreeDeliveryMeter />
          <OrderTotals />
          <Link to="/checkout" className="btn btn--primary btn--lg btn--block">
            Checkout · {formatPrice(cart.totals.total)} <ArrowRight size={18} className="arrow" />
          </Link>
          <p className="hint" style={{ textAlign: 'center' }}>
            Pay when your order arrives or at pickup.
          </p>
        </aside>
      </div>
    </>
  );
}
