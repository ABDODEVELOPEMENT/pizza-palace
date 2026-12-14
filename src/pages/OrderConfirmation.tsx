import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Info, XCircle } from 'lucide-react';
import { useSettings } from '@/context/SettingsContext';
import { telHref } from '@/lib/settings';
import { fetchOrderStatus, loadLastOrder, type PublicOrderStatus } from '@/lib/orderService';
import { STATUS_LABEL, statusSteps } from '@/lib/orderStatus';
import { cn, formatPrice } from '@/lib/format';
import { useSeo } from '@/hooks';
import { Eyebrow } from '@/components/ui';

const time = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** Polls the public status endpoint so the guest sees the kitchen move their order along. */
function useLiveStatus(id: string | undefined, enabled: boolean) {
  const [status, setStatus] = useState<PublicOrderStatus | null>(null);
  useEffect(() => {
    if (!id || !enabled) return;
    let ctrl = new AbortController();
    let stopped = false;
    const tick = async () => {
      try {
        const s = await fetchOrderStatus(id, ctrl.signal);
        if (s) setStatus(s);
        if (s && (s.status === 'completed' || s.status === 'cancelled')) stopped = true;
      } catch {
        /* offline: keep the last known status */
      }
    };
    tick();
    const t = window.setInterval(() => {
      if (stopped) return window.clearInterval(t);
      ctrl = new AbortController();
      tick();
    }, 10_000);
    return () => {
      ctrl.abort();
      window.clearInterval(t);
    };
  }, [id, enabled]);
  return status;
}

export default function OrderConfirmation() {
  const { id } = useParams();
  const order = loadLastOrder();
  const settings = useSettings();
  const call = <a href={telHref(settings.contact.phone)}>{settings.contact.phone}</a>;
  const live = useLiveStatus(id, order?.mode === 'live');
  useSeo('Order status');

  if (!order || order.id !== id) {
    return (
      <div className="container empty" style={{ minHeight: '50vh' }}>
        <h2>We can&apos;t find that order.</h2>
        <p>
          Order details are only kept in this browser tab. If you placed an order, call{' '}
          {call} and we&apos;ll check for you.
        </p>
        <Link to="/menu" className="btn btn--dark">
          Back to the menu
        </Link>
      </div>
    );
  }

  const p = order.payload;
  const store = settings.branch(p.storeId);
  const zoneName = p.address ? settings.zone(p.address.zoneId)?.name : undefined;
  const demo = order.mode === 'demo';
  const total = order.serverTotal ?? p.clientTotals.total;
  const steps = statusSteps(p.fulfilment);
  const current = live?.status ?? 'received';
  const reached = new Map((live?.events ?? [{ status: 'received' as const, at: order.placedAt }]).map((e) => [e.status, e.at]));
  const cancelled = current === 'cancelled';

  return (
    <section className="container section confirm">
      <Eyebrow>{demo ? 'Demo order' : cancelled ? 'Order cancelled' : 'Order confirmed'}</Eyebrow>
      <h1 className="display">
        {demo ? (
          <>
            This was a <em>demo.</em>
          </>
        ) : cancelled ? (
          <>
            Order <em>cancelled.</em>
          </>
        ) : (
          <>
            Thank you, <em>{p.customer.name.split(' ')[0]}.</em>
          </>
        )}
      </h1>

      {demo ? (
        <div className="notice" role="status">
          <Info size={18} aria-hidden />
          <span>
            Nothing was sent to a kitchen and nothing was charged — online ordering isn&apos;t connected yet. To order
            these pizzas for real, call {call}.
          </span>
        </div>
      ) : cancelled ? (
        <div className="notice notice--error" role="status">
          <XCircle size={18} aria-hidden />
          <span>
            The restaurant cancelled this order. Nothing was charged. Questions? Call{' '}
            {call}.
          </span>
        </div>
      ) : (
        <>
          <p className="lede">
            The kitchen has your order. {p.fulfilment === 'delivery' ? 'Expect it' : 'It will be ready'} in about{' '}
            {order.etaMinutes} minutes. This page updates on its own.
          </p>
          <ol className="tracker" aria-label="Order progress">
            {steps.map((s) => {
              const done = reached.has(s);
              return (
                <li key={s} className={cn('tracker__step', done && 'is-done', s === current && 'is-current')} aria-current={s === current ? 'step' : undefined}>
                  <span className="tracker__dot">{done && <Check size={14} />}</span>
                  <span className="tracker__label">{STATUS_LABEL[s]}</span>
                  <span className="tracker__time num">{reached.has(s) ? time(reached.get(s)!) : ''}</span>
                </li>
              );
            })}
          </ol>
        </>
      )}

      <dl className="confirm__grid">
        <div>
          <dt>Reference</dt>
          <dd className="num">{order.id}</dd>
        </div>
        <div>
          <dt>{p.fulfilment === 'delivery' ? 'Delivering to' : 'Pickup at'}</dt>
          <dd>
            {p.fulfilment === 'delivery' && p.address
              ? `${p.address.street}${p.address.apt ? `, ${p.address.apt}` : ''}${zoneName ? `, ${zoneName}` : ''}`
              : `${store?.street}, ${store?.city}`}
          </dd>
        </div>
        <div>
          <dt>Payment</dt>
          <dd>{p.payment === 'pay-on-delivery' ? 'On delivery' : 'At pickup'}</dd>
        </div>
        <div>
          <dt>Total</dt>
          <dd className="num">{formatPrice(total)}</dd>
        </div>
      </dl>

      <ul className="confirm__items">
        {p.items.map((it, i) => (
          <li key={i}>
            <span className="num">{it.quantity}×</span>
            <span>
              <strong>{it.name}</strong>
              {it.details.length > 0 && <small> — {it.details.join(' · ')}</small>}
              {it.note && <small className="line__note"> “{it.note}”</small>}
            </span>
            <span className="num">{formatPrice(it.unitPrice * it.quantity)}</span>
          </li>
        ))}
      </ul>

      <Link to="/menu" className="btn btn--dark btn--lg">
        Back to the menu
      </Link>
    </section>
  );
}
