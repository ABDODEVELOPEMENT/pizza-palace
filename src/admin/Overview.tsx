import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { formatPrice } from '@/lib/format';
import { STATUS_LABEL, ACTIVE_STATUSES } from '@/lib/orderStatus';
import { useApi, type OrderRow, type Stats } from './api';
import { AdvanceButton, EmptyState, FulfilmentTag, Kpi, LoadError, relTime, RevenueChart, StatusPill } from './ui';

const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : null);

export default function Overview() {
  const navigate = useNavigate();
  const stats = useApi<Stats>('/admin/stats', 15_000);
  const queue = useApi<{ orders: OrderRow[] }>('/admin/orders?status=active', 15_000);
  const setup = useApi<{ saved: Record<string, string> }>('/admin/settings');
  const unsaved = setup.data ? ['contact', 'hours', 'delivery', 'branches', 'promos'].filter((k) => !setup.data!.saved[k]).length : 0;

  if (stats.error && !stats.data) return <LoadError message={stats.error} onRetry={() => stats.reload()} />;
  const s = stats.data;
  const reload = () => {
    void queue.reload(true);
    void stats.reload(true);
  };
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening';
  const mixTotal = s ? s.fulfilmentMix.delivery + s.fulfilmentMix.pickup : 0;

  return (
    <>
      <div className="a-head">
        <div>
          <p className="a-head__eyebrow">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <h1>{greeting}.</h1>
        </div>
        <Link to="/admin/orders" className="a-btn">
          All orders <ArrowRight size={14} />
        </Link>
      </div>

      {unsaved > 0 && (
        <Link to="/admin/settings" className="a-card sform__setup sform__setup--link">
          <strong>Finish setting up your restaurant</strong>
          <span>
            {unsaved} settings {unsaved === 1 ? 'section still shows' : 'sections still show'} the template&apos;s example values
            (address, hours, delivery zones…). Review them <ArrowRight size={13} aria-hidden />
          </span>
        </Link>
      )}

      <section className="kpis" aria-label="Today">
        {s ? (
          <>
            <Kpi label="Revenue today" value={formatPrice(s.today.revenue)} delta={pct(s.today.revenue, s.yesterday.revenue)} />
            <Kpi label="Orders today" value={String(s.today.orders)} delta={pct(s.today.orders, s.yesterday.orders)} />
            <Kpi label="Average ticket" value={formatPrice(s.today.averageTicket)} hint="Today, excl. cancelled" />
            <Kpi label="In progress" value={String(s.active)} hint={s.active ? 'Orders still in the kitchen' : 'Kitchen is clear'} />
          </>
        ) : (
          Array.from({ length: 4 }, (_, i) => <div key={i} className="kpi skeleton" style={{ height: 112 }} />)
        )}
      </section>

      <div className="a-grid">
        <section className="a-card a-card--wide" aria-labelledby="queue-title">
          <div className="a-card__head">
            <h2 id="queue-title">Live queue</h2>
            <div className="a-statusbar">
              {ACTIVE_STATUSES.map((st) => (
                <span key={st}>
                  {STATUS_LABEL[st]} <b className="num">{s?.byStatus[st] ?? 0}</b>
                </span>
              ))}
            </div>
          </div>
          {queue.data && queue.data.orders.length === 0 ? (
            <EmptyState title="No orders in progress.">New orders appear here automatically.</EmptyState>
          ) : (
            <ul className="queue">
              {(queue.data?.orders ?? [])
                .slice()
                .reverse()
                .map((o) => (
                  <li key={o.id} className="queue__row" onClick={() => navigate(`/admin/orders/${o.id}`)}>
                    <div className="queue__id">
                      <Link to={`/admin/orders/${o.id}`} onClick={(e) => e.stopPropagation()} className="num">
                        {o.id}
                      </Link>
                      <span>{relTime(o.createdAt)}</span>
                    </div>
                    <div className="queue__who">
                      <strong>{o.customer.name}</strong>
                      <span>
                        {o.totals.count} {o.totals.count === 1 ? 'item' : 'items'} · <FulfilmentTag f={o.fulfilment} />
                      </span>
                    </div>
                    <StatusPill status={o.status} />
                    <span className="queue__total num">{formatPrice(o.totals.total)}</span>
                    <AdvanceButton order={o} onDone={reload} />
                  </li>
                ))}
            </ul>
          )}
        </section>

        <section className="a-card a-card--wide" aria-labelledby="rev-title">
          <div className="a-card__head">
            <h2 id="rev-title">Revenue, last 14 days</h2>
            {s && (
              <p className="a-card__meta">
                <span className="num">{formatPrice(s.period.revenue)}</span> · {s.period.orders} orders · avg{' '}
                <span className="num">{formatPrice(s.period.averageTicket)}</span>
              </p>
            )}
          </div>
          {s ? (
            s.period.orders ? <RevenueChart series={s.series} /> : <EmptyState title="No sales yet in this period." />
          ) : (
            <div className="skeleton" style={{ height: 240 }} />
          )}
        </section>

        <section className="a-card" aria-labelledby="top-title">
          <div className="a-card__head">
            <h2 id="top-title">Best sellers</h2>
            <span className="a-card__meta">14 days</span>
          </div>
          {s && s.topProducts.length ? (
            <ol className="toplist">
              {s.topProducts.map((p, i) => (
                <li key={p.id}>
                  <span className="toplist__n num">{i + 1}</span>
                  <span className="toplist__name">{p.name}</span>
                  <span className="num">{p.quantity} sold</span>
                  <span className="num muted">{formatPrice(p.revenue)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState title="Nothing sold yet." />
          )}
        </section>

        <section className="a-card" aria-labelledby="mix-title">
          <div className="a-card__head">
            <h2 id="mix-title">Delivery vs pickup</h2>
            <span className="a-card__meta">14 days</span>
          </div>
          {s && mixTotal ? (
            <div className="mix">
              <div className="mix__bar" role="img" aria-label={`${s.fulfilmentMix.delivery} delivery, ${s.fulfilmentMix.pickup} pickup`}>
                <span style={{ width: `${(s.fulfilmentMix.delivery / mixTotal) * 100}%` }} className="mix__delivery" />
                <span style={{ width: `${(s.fulfilmentMix.pickup / mixTotal) * 100}%` }} className="mix__pickup" />
              </div>
              <dl className="mix__legend">
                <div>
                  <dt>
                    <i className="mix__swatch mix__delivery" /> Delivery
                  </dt>
                  <dd className="num">
                    {s.fulfilmentMix.delivery} · {Math.round((s.fulfilmentMix.delivery / mixTotal) * 100)}%
                  </dd>
                </div>
                <div>
                  <dt>
                    <i className="mix__swatch mix__pickup" /> Pickup
                  </dt>
                  <dd className="num">
                    {s.fulfilmentMix.pickup} · {Math.round((s.fulfilmentMix.pickup / mixTotal) * 100)}%
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <EmptyState title="No orders yet." />
          )}
        </section>
      </div>
    </>
  );
}
