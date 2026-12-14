import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Mail, MapPin, Phone, Printer, Store as StoreIcon } from 'lucide-react';
import { useSettings } from '@/context/SettingsContext';
import { STATUS_LABEL, statusSteps } from '@/lib/orderStatus';
import { cn, formatPrice } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import { setOrderStatus, useApi, type OrderRow } from './api';
import { AdvanceButton, clock, dateTime, FulfilmentTag, LoadError, StatusPill } from './ui';

export default function OrderDetail() {
  const { id = '' } = useParams();
  const { notify } = useToast();
  const { data: o, error, reload, setData } = useApi<OrderRow>(`/admin/orders/${encodeURIComponent(id)}`, 20_000);
  const settings = useSettings();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);

  if (error && !o) return <LoadError message={error} onRetry={() => reload()} />;
  if (!o) return <div className="skeleton" style={{ height: 420 }} />;

  const store = settings.branch(o.storeId);
  // Orders placed before neighbourhoods existed stored a ZIP code instead.
  const area = o.address ? o.address.zone || (o.address as { zip?: string }).zip || '' : '';
  const reached = new Map(o.events.map((e) => [e.status, e.at]));
  const finished = o.status === 'completed' || o.status === 'cancelled';

  const cancel = async () => {
    setBusy(true);
    try {
      setData(await setOrderStatus(o.id, 'cancelled'));
      notify(`${o.id} cancelled`);
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
      setConfirmCancel(false);
    }
  };

  return (
    <>
      <Link to="/admin/orders" className="a-back">
        <ArrowLeft size={15} /> Orders
      </Link>

      <div className="a-head">
        <div>
          <p className="a-head__eyebrow">Placed {dateTime(o.createdAt)}</p>
          <h1 className="num">{o.id}</h1>
          <div className="a-head__tags">
            <StatusPill status={o.status} />
            <FulfilmentTag f={o.fulfilment} />
          </div>
        </div>
        <div className="a-head__actions">
          <button type="button" className="a-btn" onClick={() => window.print()}>
            <Printer size={14} /> Print ticket
          </button>
          {!finished &&
            (confirmCancel ? (
              <span className="a-confirm" role="group" aria-label="Confirm cancellation">
                Cancel this order?
                <button type="button" className="a-btn a-btn--danger a-btn--sm" onClick={cancel} disabled={busy}>
                  Yes, cancel
                </button>
                <button type="button" className="a-btn a-btn--sm" onClick={() => setConfirmCancel(false)}>
                  Keep
                </button>
              </span>
            ) : (
              <button type="button" className="a-btn a-btn--ghost-danger" onClick={() => setConfirmCancel(true)}>
                Cancel order
              </button>
            ))}
          <AdvanceButton order={o} onDone={setData} size="md" />
        </div>
      </div>

      {o.status !== 'cancelled' && (
        <ol className="a-steps" aria-label="Progress">
          {statusSteps(o.fulfilment).map((s) => (
            <li key={s} className={cn(reached.has(s) && 'is-done', s === o.status && 'is-current')}>
              <span>{STATUS_LABEL[s]}</span>
              <small className="num">{reached.has(s) ? clock(reached.get(s)!) : '—'}</small>
            </li>
          ))}
        </ol>
      )}

      <div className="a-detail">
        <section className="a-card ticket" aria-labelledby="items-title">
          <div className="a-card__head">
            <h2 id="items-title">Items</h2>
            <span className="a-card__meta">
              {o.totals.count} {o.totals.count === 1 ? 'item' : 'items'}
            </span>
          </div>
          <ul className="ticket__lines">
            {o.lines.map((l) => (
              <li key={l.key}>
                <span className="ticket__qty num">{l.quantity}×</span>
                <div>
                  <strong>{l.name}</strong>
                  {l.details.map((d) => (
                    <span key={d} className="a-sub">
                      {d}
                    </span>
                  ))}
                  {l.note && <span className="ticket__note">“{l.note}”</span>}
                </div>
                <span className="num">{formatPrice(l.unitPrice * l.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="ticket__totals">
            <div>
              <dt>Subtotal</dt>
              <dd className="num">{formatPrice(o.totals.subtotal)}</dd>
            </div>
            {o.totals.discount > 0 && (
              <div>
                <dt>Promo {o.promo}</dt>
                <dd className="num">−{formatPrice(o.totals.discount)}</dd>
              </div>
            )}
            <div>
              <dt>Delivery</dt>
              <dd className="num">{o.totals.deliveryFee ? formatPrice(o.totals.deliveryFee) : 'Free'}</dd>
            </div>
            {o.totals.tax > 0 && (
              <div>
                <dt>Tax</dt>
                <dd className="num">{formatPrice(o.totals.tax)}</dd>
              </div>
            )}
            <div className="is-total">
              <dt>Total · {o.payment === 'pay-on-delivery' ? 'pay on delivery' : 'pay at pickup'}</dt>
              <dd className="num">{formatPrice(o.totals.total)}</dd>
            </div>
          </dl>
          {o.instructions && (
            <p className="ticket__instructions">
              <strong>Customer note:</strong> {o.instructions}
            </p>
          )}
        </section>

        <div className="a-detail__side">
          <section className="a-card" aria-labelledby="cust-title">
            <div className="a-card__head">
              <h2 id="cust-title">Customer</h2>
            </div>
            <p className="a-big">{o.customer.name}</p>
            <ul className="a-contact">
              <li>
                <Phone size={15} aria-hidden /> <a href={`tel:${o.customer.phone.replace(/[^\d+]/g, '')}`}>{o.customer.phone}</a>
              </li>
              <li>
                <Mail size={15} aria-hidden /> <a href={`mailto:${o.customer.email}`}>{o.customer.email}</a>
              </li>
            </ul>
          </section>

          <section className="a-card" aria-labelledby="ful-title">
            <div className="a-card__head">
              <h2 id="ful-title">{o.fulfilment === 'delivery' ? 'Deliver to' : 'Pickup at'}</h2>
            </div>
            <ul className="a-contact">
              {o.address && (
                <li>
                  <MapPin size={15} aria-hidden />
                  <span>
                    {o.address.street}
                    {o.address.apt ? `, ${o.address.apt}` : ''}
                    {area && (
                      <>
                        <br />
                        {area}
                      </>
                    )}
                  </span>
                </li>
              )}
              <li>
                <StoreIcon size={15} aria-hidden />
                <span>{store ? `${store.name.replace('PizzaHub - ', '')} kitchen` : o.storeId}</span>
              </li>
            </ul>
          </section>

          <section className="a-card" aria-labelledby="hist-title">
            <div className="a-card__head">
              <h2 id="hist-title">History</h2>
            </div>
            <ol className="a-history">
              {[...o.events].reverse().map((e, i) => (
                <li key={i}>
                  <StatusPill status={e.status} />
                  <span className="num">{dateTime(e.at)}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}
