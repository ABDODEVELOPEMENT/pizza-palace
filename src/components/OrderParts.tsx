import { useState } from 'react';
import { AlertCircle, Tag } from 'lucide-react';
import type { CartLine } from '@/types';
import { useToast } from '@/context/ToastContext';
import { useCart } from '@/context/CartContext';
import { validatePromo } from '@/lib/cart';
import { checkPromo, OrderError } from '@/lib/orderService';
import { useSettings } from '@/context/SettingsContext';
import { formatPrice } from '@/lib/format';
import { Stepper } from './ui';
import { productFocus } from './Photo';
import { useMenu } from '@/context/MenuContext';

/** Editable list of order lines — shared by the drawer and the cart page. */
export function OrderLines({ lines, readOnly }: { lines: CartLine[]; readOnly?: boolean }) {
  const { setQty, remove } = useCart();
  const { getById } = useMenu();
  return (
    <ul aria-label="Items in your order">
      {lines.map((l) => (
        <li key={l.key} className="line">
          <img src={l.image} alt="" loading="lazy" style={{ objectPosition: productFocus(getById(l.productId)?.photo) }} />
          <div>
            <h3>{l.name}</h3>
            <div className="line__meta">
              {l.details.map((d) => (
                <div key={d}>{d}</div>
              ))}
              {l.note && <div className="line__note">“{l.note}”</div>}
              {readOnly && <div>Qty {l.quantity}</div>}
            </div>
            {!readOnly && (
              <div style={{ marginTop: 10 }}>
                <Stepper small min={0} value={l.quantity} onChange={(n) => setQty(l.key, n)} label={`${l.name} quantity`} />
              </div>
            )}
          </div>
          <div className="line__side">
            <strong className="num">{formatPrice(l.unitPrice * l.quantity)}</strong>
            {!readOnly && (
              <button type="button" className="line__remove" onClick={() => remove(l.key)}>
                Remove
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Price breakdown. Every number shown here comes from computeTotals(). */
export function OrderTotals({ showDelivery = true }: { showDelivery?: boolean }) {
  const { totals, fulfilment, promo, zone } = useCart();
  const estimate = fulfilment === 'delivery' && !zone && totals.deliveryFee > 0;
  return (
    <dl className="totals">
      <div>
        <dt>
          Subtotal · {totals.count} {totals.count === 1 ? 'item' : 'items'}
        </dt>
        <dd>{formatPrice(totals.subtotal)}</dd>
      </div>
      {totals.discount > 0 && (
        <div className="is-discount">
          <dt>Promo {promo}</dt>
          <dd>−{formatPrice(totals.discount)}</dd>
        </div>
      )}
      {showDelivery && (
        <div>
          <dt>{fulfilment === 'delivery' ? (zone ? `Delivery · ${zone.name}` : 'Delivery') : 'Pickup'}</dt>
          <dd>{totals.deliveryFee ? `${estimate ? 'from ' : ''}${formatPrice(totals.deliveryFee)}` : 'Free'}</dd>
        </div>
      )}
      <div className="is-total">
        <dt>Total</dt>
        <dd>{formatPrice(totals.total)}</dd>
      </div>
    </dl>
  );
}

export function FreeDeliveryMeter() {
  const { totals, fulfilment } = useCart();
  const { delivery } = useSettings();
  if (fulfilment !== 'delivery' || totals.count === 0 || !totals.hasFreeDelivery) return null;
  return (
    <div className="meter">
      <span>
        {totals.awayFromFree > 0 ? (
          <>
            Add <strong>{formatPrice(totals.awayFromFree)}</strong> more for free delivery
          </>
        ) : (
          <>You&apos;ve unlocked free delivery (orders over {formatPrice(delivery.freeThreshold ?? 0)})</>
        )}
      </span>
      <div
        className="meter__track"
        role="progressbar"
        aria-label="Progress to free delivery"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(totals.freeDeliveryProgress * 100)}
      >
        <div className="meter__fill" style={{ width: `${totals.freeDeliveryProgress * 100}%` }} />
      </div>
    </div>
  );
}

export function PromoField() {
  const cart = useCart();
  const { notify } = useToast();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Not a <form>: this field also lives inside the checkout form, and forms cannot nest.
  const apply = async () => {
    setBusy(true);
    try {
      const rule = await checkPromo(code.trim());
      if (!rule) return setError('This promo code is not valid');
      const res = validatePromo(rule.code, cart.totals.subtotal, { deliveryFee: 0, freeDeliveryThreshold: null, minOrder: 0, promos: [rule] });
      if (!res.ok) return setError(res.reason);
      cart.applyPromo(rule.code, rule);
      notify(`Promo applied — ${rule.label}`);
      setCode('');
      setError('');
    } catch (e) {
      setError(e instanceof OrderError ? e.message : 'We could not check this code. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (cart.promo) {
    return (
      <div className="promo-applied">
        <Tag size={16} aria-hidden />
        <span>
          <strong>{cart.promo}</strong> {cart.totals.promoValid ? 'applied' : '— not eligible for this order'}
        </span>
        <button type="button" onClick={cart.removePromo}>
          Remove
        </button>
      </div>
    );
  }

  return (
    <div className="field">
      <label className="label" htmlFor="promo">
        Promo code
      </label>
      <div className="promo-form">
        <input
          id="promo"
          className="input"
          value={code}
          autoComplete="off"
          aria-invalid={!!error}
          aria-describedby={error ? 'promo-error' : 'promo-hint'}
          onChange={(e) => {
            setCode(e.target.value);
            setError('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (code.trim() && !busy) void apply();
            }
          }}
        />
        <button type="button" className="btn btn--dark" disabled={!code.trim() || busy} onClick={() => void apply()}>
          {busy ? 'Checking…' : 'Apply'}
        </button>
      </div>
      {error ? (
        <span id="promo-error" className="field-error">
          <AlertCircle size={14} /> {error}
        </span>
      ) : (
        <span id="promo-hint" className="hint">
          Have a code? Enter it here.
        </span>
      )}
    </div>
  );
}

export function FulfilmentToggle() {
  const { fulfilment, setFulfilment } = useCart();
  const { delivery } = useSettings();
  const deliveryOff = !delivery.enabled || delivery.zones.length === 0;
  return (
    <fieldset className="seg" aria-label="Delivery or pickup">
      <legend className="sr-only">Delivery or pickup</legend>
      {(['delivery', 'pickup'] as const).map((f) => (
        <label key={f} className="seg__opt">
          <input
            type="radio"
            name="fulfilment"
            checked={fulfilment === f}
            disabled={f === 'delivery' && deliveryOff}
            onChange={() => setFulfilment(f)}
          />
          <span>
            <strong>{f === 'delivery' ? 'Delivery' : 'Pickup'}</strong>
            <small>{f === 'delivery' ? (deliveryOff ? 'Unavailable' : `~${delivery.etaMinutes} min`) : '~20 min'}</small>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
