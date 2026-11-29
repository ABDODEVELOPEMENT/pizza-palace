import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, ShoppingBag, X } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatPrice } from '@/lib/format';
import { useEscape, useScrollLock } from '@/hooks';
import { FreeDeliveryMeter, OrderLines, OrderTotals } from '../OrderParts';

export function CartDrawer() {
  const { isDrawerOpen, closeDrawer, lines, totals } = useCart();
  const { pathname } = useLocation();
  const closeRef = useRef<HTMLButtonElement>(null);

  useScrollLock(isDrawerOpen);
  useEscape(closeDrawer, isDrawerOpen);

  // Close on navigation, focus the close button on open.
  useEffect(() => {
    closeDrawer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
  useEffect(() => {
    if (isDrawerOpen) closeRef.current?.focus();
  }, [isDrawerOpen]);

  if (!isDrawerOpen) return null;

  return (
    <>
      <div className="scrim" onClick={closeDrawer} aria-hidden />
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <div className="drawer__head">
          <h2 id="drawer-title">Your order</h2>
          <button ref={closeRef} type="button" className="icon-btn" onClick={closeDrawer} aria-label="Close order">
            <X size={18} />
          </button>
        </div>
        <div className="drawer__body">
          {lines.length === 0 ? (
            <div className="empty">
              <ShoppingBag size={36} strokeWidth={1.3} aria-hidden />
              <h2>Nothing here yet</h2>
              <p>Every pizza is baked to order. Start with a classic.</p>
              <Link to="/menu" className="btn btn--dark">
                Browse the menu
              </Link>
            </div>
          ) : (
            <OrderLines lines={lines} />
          )}
        </div>
        {lines.length > 0 && (
          <div className="drawer__foot">
            <FreeDeliveryMeter />
            <OrderTotals />
            <Link to="/checkout" className="btn btn--primary btn--lg btn--block">
              Checkout · {formatPrice(totals.total)} <ArrowRight size={18} className="arrow" />
            </Link>
            <Link to="/cart" className="btn btn--ghost btn--block">
              View full cart
            </Link>
          </div>
        )}
      </aside>
    </>
  );
}

/** Sticky mobile bar — keeps the path to checkout one tap away. */
export function OrderBar() {
  const { totals, openDrawer } = useCart();
  const { pathname } = useLocation();
  const hidden = totals.count === 0 || pathname === '/cart' || pathname === '/checkout' || pathname.startsWith('/order');

  useEffect(() => {
    document.body.classList.toggle('has-order-bar', !hidden);
    return () => document.body.classList.remove('has-order-bar');
  }, [hidden]);

  if (hidden) return null;
  return (
    <div className="order-bar" role="region" aria-label="Order summary">
      <span>
        <strong>{totals.count}</strong> {totals.count === 1 ? 'item' : 'items'} · {formatPrice(totals.total)}
      </span>
      <button type="button" className="btn btn--primary btn--sm" onClick={openDrawer}>
        View order
      </button>
    </div>
  );
}
