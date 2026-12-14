import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Info, Loader2, Lock } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useSettings } from '@/context/SettingsContext';
import { telHref } from '@/lib/settings';
import {
  buildOrderPayload,
  EMPTY_CHECKOUT,
  validateCheckout,
  type CheckoutErrors,
  type CheckoutForm,
} from '@/lib/checkout';
import { OrderError, orderMode, saveLastOrder, submitOrder } from '@/lib/orderService';
import { formatPrice } from '@/lib/format';
import { useLocalStorage, useSeo } from '@/hooks';
import { FreeDeliveryMeter, FulfilmentToggle, OrderLines, OrderTotals, PromoField } from '@/components/OrderParts';
import { PageHead } from '@/components/ui';

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: ReactNode;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      {children}
      {error ? (
        <span id={`${id}-error`} className="field-error">
          <AlertCircle size={14} aria-hidden /> {error}
        </span>
      ) : (
        hint && <span className="hint">{hint}</span>
      )}
    </div>
  );
}

export default function Checkout() {
  useSeo('Checkout', 'Complete your PizzaHub order.');
  const cart = useCart();
  const settings = useSettings();
  const { contact } = settings;
  const pickupBranches = settings.branches.filter((b) => b.pickup);
  const firstPickup = pickupBranches[0]?.id ?? '';
  const navigate = useNavigate();
  // Contact details are remembered on this device for faster repeat orders (never the payment).
  const [saved, setSaved] = useLocalStorage<Pick<CheckoutForm, 'name' | 'email' | 'phone' | 'street' | 'apt' | 'zoneId'>>(
    'pizza-palace:customer',
    { name: '', email: '', phone: '', street: '', apt: '', zoneId: '' },
  );
  const [form, setForm] = useState<CheckoutForm>(() => ({
    ...EMPTY_CHECKOUT,
    ...saved,
    zoneId: cart.zoneId ?? saved.zoneId ?? '',
    storeId: firstPickup,
    fulfilment: cart.fulfilment,
  }));
  const [errors, setErrors] = useState<CheckoutErrors>({});
  const [status, setStatus] = useState<'idle' | 'submitting' | 'error'>('idle');
  const [submitError, setSubmitError] = useState('');
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Keep the form's fulfilment and payment in sync with the cart toggle.
  useEffect(() => {
    setForm((f) => ({
      ...f,
      fulfilment: cart.fulfilment,
      payment: cart.fulfilment === 'delivery' ? 'pay-on-delivery' : 'pay-at-pickup',
    }));
    setErrors({});
  }, [cart.fulfilment]);

  useEffect(() => () => abortRef.current?.abort(), []);

  // The cart prices delivery for the chosen neighbourhood; keep both in step.
  const { zoneId: cartZone, setZone } = cart;
  useEffect(() => {
    if (form.zoneId !== (cartZone ?? '')) setZone(form.zoneId || null);
  }, [form.zoneId, cartZone, setZone]);

  // Saved settings may arrive after the first render.
  useEffect(() => {
    if (!form.storeId && firstPickup) setForm((f) => ({ ...f, storeId: firstPickup }));
  }, [form.storeId, firstPickup]);

  const set = <K extends keyof CheckoutForm>(key: K, value: CheckoutForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const bind = (key: 'name' | 'email' | 'phone' | 'street' | 'apt') => ({
    id: `co-${key}`,
    value: form[key],
    'aria-invalid': !!errors[key],
    'aria-describedby': errors[key] ? `co-${key}-error` : undefined,
    onChange: (e: { target: { value: string } }) => set(key, e.target.value),
  });

  if (cart.lines.length === 0) {
    return (
      <>
        <PageHead eyebrow="Checkout" title={<>Your order is <em>empty</em></>} />
        <div className="container empty">
          <p>Add something from the menu first.</p>
          <Link to="/menu" className="btn btn--primary btn--lg">
            Browse the menu
          </Link>
        </div>
      </>
    );
  }

  const zone = settings.zone(form.zoneId);
  const deliveryBranch = zone ? settings.branch(zone.branchId) : undefined;
  const closed = !settings.status.open;
  const short = cart.totals.belowMinimum;
  const blocked = closed || short > 0;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (blocked) return;
    const errs = validateCheckout(form, {
      deliveryEnabled: settings.delivery.enabled,
      zones: settings.delivery.zones,
      branches: settings.branches,
    });
    setErrors(errs);
    if (Object.keys(errs).length) {
      setStatus('idle');
      requestAnimationFrame(() => errorSummaryRef.current?.focus());
      return;
    }

    setStatus('submitting');
    setSubmitError('');
    abortRef.current = new AbortController();
    try {
      const { subtotal, discount, deliveryFee, tax, total } = cart.totals;
      const payload = buildOrderPayload(form, cart.lines, cart.totals.promoValid ? cart.promo : null, {
        subtotal,
        discount,
        deliveryFee,
        tax,
        total,
      }, zone);
      const result = await submitOrder(payload, abortRef.current.signal);
      saveLastOrder(result);
      setSaved({ name: form.name, email: form.email, phone: form.phone, street: form.street, apt: form.apt, zoneId: form.zoneId });
      cart.clear();
      navigate(`/order/${result.id}`, { replace: true });
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setStatus('error');
      setSubmitError(err instanceof OrderError ? err.message : 'Something went wrong. Your order was not placed.');
    }
  };

  const errorList = Object.entries(errors).filter(([, v]) => v) as [keyof CheckoutForm, string][];

  return (
    <>
      <PageHead eyebrow="Step 2 of 2" title={<>Check<em>out</em></>} crumbs={[{ to: '/cart', label: 'Your order' }, { label: 'Checkout' }]} />

      <form className="container checkout-grid section" style={{ paddingTop: 48 }} onSubmit={onSubmit} noValidate>
        <div className="checkout-form">
          {orderMode === 'demo' && (
            <div className="notice">
              <Info size={18} aria-hidden />
              <span>
                <strong>Demo mode.</strong> Online ordering isn&apos;t connected to a kitchen yet, so placing this order
                won&apos;t send it anywhere or charge you. To order for real, call{' '}
                <a href={telHref(contact.phone)} style={{ textDecoration: 'underline' }}>
                  {contact.phone}
                </a>
                .
              </span>
            </div>
          )}

          {errorList.length > 0 && (
            <div className="notice notice--error" ref={errorSummaryRef} tabIndex={-1} role="alert">
              <AlertCircle size={18} aria-hidden />
              <div>
                <strong>Please check {errorList.length === 1 ? 'one detail' : `${errorList.length} details`}:</strong>
                <ul style={{ marginTop: 6, display: 'grid', gap: 2 }}>
                  {errorList.map(([k, msg]) => (
                    <li key={k}>
                      <a href={`#co-${k}`} style={{ textDecoration: 'underline' }}>
                        {msg}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <section className="co-step" aria-labelledby="step-contact">
            <h2 id="step-contact">
              <span>01</span> Your details
            </h2>
            <div className="form-grid">
              <Field id="co-name" label="Full name" error={errors.name}>
                <input className="input" autoComplete="name" {...bind('name')} />
              </Field>
              <Field id="co-phone" label="Phone" error={errors.phone} hint="Only used if we need to reach you about this order.">
                <input className="input" type="tel" inputMode="tel" autoComplete="tel" {...bind('phone')} />
              </Field>
              <div style={{ gridColumn: '1 / -1' }}>
                <Field id="co-email" label="Email" error={errors.email} hint="We'll send your receipt here.">
                  <input className="input" type="email" autoComplete="email" {...bind('email')} />
                </Field>
              </div>
            </div>
          </section>

          <section className="co-step" aria-labelledby="step-fulfil">
            <h2 id="step-fulfil">
              <span>02</span> Delivery or pickup
            </h2>
            <FulfilmentToggle />
            {form.fulfilment === 'delivery' ? (
              <div className="form-grid" style={{ marginTop: 20 }}>
                <div style={{ gridColumn: '1 / -1' }}>
                  <Field id="co-street" label="Street address" error={errors.street}>
                    <input className="input" autoComplete="address-line1" {...bind('street')} />
                  </Field>
                </div>
                <Field id="co-apt" label={<>Apt, floor, buzzer <small>optional</small></>}>
                  <input className="input" autoComplete="address-line2" {...bind('apt')} />
                </Field>
                <Field
                  id="co-zoneId"
                  label="Neighbourhood"
                  error={errors.zoneId}
                  hint={
                    zone
                      ? `Delivery ${zone.fee ? formatPrice(zone.fee) : 'free'}${zone.minOrder ? ` · minimum order ${formatPrice(zone.minOrder)}` : ''}${deliveryBranch ? ` · from ${deliveryBranch.name.replace('PizzaHub - ', '')}` : ''}`
                      : "Not listed? We don't deliver there yet — choose pickup."
                  }
                >
                  <select
                    id="co-zoneId"
                    className="input"
                    value={form.zoneId}
                    aria-invalid={!!errors.zoneId}
                    aria-describedby={errors.zoneId ? 'co-zoneId-error' : undefined}
                    onChange={(e) => set('zoneId', e.target.value)}
                  >
                    <option value="">Choose…</option>
                    {settings.delivery.zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            ) : (
              <div role="radiogroup" aria-labelledby="step-fulfil" className="store-options" id="co-storeId">
                {pickupBranches.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    role="radio"
                    className="option"
                    aria-checked={form.storeId === l.id}
                    onClick={() => set('storeId', l.id)}
                  >
                    <strong>{l.name.replace('PizzaHub - ', '')}</strong>
                    <span>
                      {l.street}, {l.city}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="co-step" aria-labelledby="step-pay">
            <h2 id="step-pay">
              <span>03</span> Payment
            </h2>
            <div className="option is-selected" id="co-payment">
              <strong>{form.fulfilment === 'delivery' ? 'Pay on delivery' : 'Pay at pickup'}</strong>
              <span>Cash or card when you receive your order. No card details are collected on this site.</span>
            </div>
            {errors.payment && (
              <span className="field-error">
                <AlertCircle size={14} /> {errors.payment}
              </span>
            )}
          </section>

          <section className="co-step" aria-labelledby="step-notes">
            <h2 id="step-notes">
              <span>04</span> Anything else?
            </h2>
            <Field id="co-instructions" label={<>Order notes <small>optional</small></>}>
              <textarea
                id="co-instructions"
                className="textarea"
                maxLength={300}
                placeholder={form.fulfilment === 'delivery' ? 'Gate code, leave at the door…' : 'Arriving around 7:30…'}
                value={form.instructions}
                onChange={(e) => set('instructions', e.target.value)}
              />
            </Field>
          </section>
        </div>

        <aside className="summary summary--sticky" aria-labelledby="co-summary">
          <h2 id="co-summary">Order summary</h2>
          <OrderLines lines={cart.lines} readOnly />
          <PromoField />
          <FreeDeliveryMeter />
          <OrderTotals />

          {status === 'error' && (
            <div className="notice notice--error" role="alert">
              <AlertCircle size={18} aria-hidden />
              <span>
                {submitError} Your order has <strong>not</strong> been placed — nothing was charged. You can try again
                or call <a href={telHref(contact.phone)}>{contact.phone}</a>.
              </span>
            </div>
          )}

          {closed && (
            <div className="notice" role="status">
              <Info size={18} aria-hidden />
              <span>
                <strong>We&apos;re closed right now.</strong> {settings.status.label.replace(/^Closed — o/, 'O')}. Your basket is
                saved — come back then.
              </span>
            </div>
          )}
          {!closed && short > 0 && (
            <div className="notice" role="status">
              <Info size={18} aria-hidden />
              <span>
                Delivery to {zone?.name} needs a minimum order of {formatPrice(cart.minOrder)} — add{' '}
                <strong>{formatPrice(short)}</strong> more, or choose pickup.
              </span>
            </div>
          )}

          <button
            type="submit"
            className="btn btn--primary btn--lg btn--block"
            disabled={status === 'submitting' || blocked}
            aria-busy={status === 'submitting'}
          >
            {status === 'submitting' ? (
              <>
                <Loader2 size={18} className="spin" /> Placing order…
              </>
            ) : (
              <>
                <Lock size={16} /> {orderMode === 'demo' ? 'Place demo order' : 'Place order'} · {formatPrice(cart.totals.total)}
                <ArrowRight size={18} className="arrow" />
              </>
            )}
          </button>
          <p className="hint" style={{ textAlign: 'center' }}>
            By ordering you agree to be contacted about this order.
          </p>
        </aside>
      </form>
    </>
  );
}
