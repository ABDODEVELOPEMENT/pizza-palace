import { useDeferredValue, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Download, Search } from 'lucide-react';
import type { OrderStatus } from '@/types';
import { STATUS_LABEL } from '@/lib/orderStatus';
import { formatPrice } from '@/lib/format';
import { useApi, type OrderRow } from './api';
import { AdvanceButton, dateTime, EmptyState, FulfilmentTag, LoadError, relTime, StatusPill } from './ui';

const TABS: { id: string; label: string }[] = [
  { id: 'active', label: 'In progress' },
  { id: '', label: 'All' },
  { id: 'received', label: STATUS_LABEL.received },
  { id: 'completed', label: STATUS_LABEL.completed },
  { id: 'cancelled', label: STATUS_LABEL.cancelled },
];

const RANGES = [
  { id: 'today', label: 'Today', days: 0 },
  { id: '7d', label: '7 days', days: 6 },
  { id: '30d', label: '30 days', days: 29 },
  { id: 'all', label: 'All time', days: null },
] as const;

const startOf = (daysAgo: number) => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
};

function toCsv(rows: OrderRow[]) {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['Order', 'Placed', 'Status', 'Type', 'Customer', 'Email', 'Phone', 'Items', 'Subtotal', 'Discount', 'Delivery', 'Tax', 'Total'];
  const lines = rows.map((o) =>
    [
      o.id,
      o.createdAt,
      o.status,
      o.fulfilment,
      o.customer.name,
      o.customer.email,
      o.customer.phone,
      o.lines.map((l) => `${l.quantity}x ${l.name}`).join('; '),
      (o.totals.subtotal / 100).toFixed(2),
      (o.totals.discount / 100).toFixed(2),
      (o.totals.deliveryFee / 100).toFixed(2),
      (o.totals.tax / 100).toFixed(2),
      (o.totals.total / 100).toFixed(2),
    ]
      .map(esc)
      .join(','),
  );
  return [head.join(','), ...lines].join('\r\n');
}

export default function Orders() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? 'active';
  const range = (params.get('range') ?? '7d') as (typeof RANGES)[number]['id'];
  const [q, setQ] = useState(params.get('q') ?? '');
  const query = useDeferredValue(q.trim());

  const path = useMemo(() => {
    const sp = new URLSearchParams();
    if (status) sp.set('status', status);
    const r = RANGES.find((x) => x.id === range);
    if (r && r.days !== null && status !== 'active') sp.set('from', startOf(r.days));
    if (query) sp.set('q', query);
    return `/admin/orders?${sp}`;
  }, [status, range, query]);

  const { data, error, loading, reload } = useApi<{ orders: OrderRow[] }>(path, 15_000);
  const orders = data?.orders ?? [];
  const revenue = orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.totals.total, 0);

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    next.set(k, v);
    setParams(next, { replace: true });
  };

  const exportCsv = () => {
    const blob = new Blob([toCsv(orders)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `pizza-palace-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <div className="a-head">
        <div>
          <p className="a-head__eyebrow">Orders</p>
          <h1>
            {orders.length} {status === 'active' ? 'in progress' : orders.length === 1 ? 'order' : 'orders'}
          </h1>
        </div>
        <button type="button" className="a-btn" onClick={exportCsv} disabled={!orders.length}>
          <Download size={14} /> Export CSV
        </button>
      </div>

      <div className="a-filters">
        <div className="a-tabs" role="tablist" aria-label="Status">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={status === t.id} onClick={() => set('status', t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="a-filters__right">
          {status !== 'active' && (
            <div className="a-seg" role="group" aria-label="Date range">
              {RANGES.map((r) => (
                <button key={r.id} type="button" aria-pressed={range === r.id} onClick={() => set('range', r.id)}>
                  {r.label}
                </button>
              ))}
            </div>
          )}
          <label className="a-search">
            <Search size={15} aria-hidden />
            <span className="sr-only">Search orders</span>
            <input type="search" placeholder="Order, name, email, phone" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
      </div>

      {error && !data ? (
        <LoadError message={error} onRetry={() => reload()} />
      ) : (
        <section className="a-card a-card--flush">
          {!loading && orders.length === 0 ? (
            <EmptyState title="No orders match these filters." />
          ) : (
            <div className="a-table-wrap">
              <table className="a-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Placed</th>
                    <th>Customer</th>
                    <th>Type</th>
                    <th className="num-col">Items</th>
                    <th className="num-col">Total</th>
                    <th>Status</th>
                    <th>
                      <span className="sr-only">Action</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id} onClick={() => navigate(`/admin/orders/${o.id}`)} className="is-clickable">
                      <td>
                        <Link to={`/admin/orders/${o.id}`} className="num a-link" onClick={(e) => e.stopPropagation()}>
                          {o.id}
                        </Link>
                      </td>
                      <td title={dateTime(o.createdAt)}>{relTime(o.createdAt)}</td>
                      <td>
                        <strong>{o.customer.name}</strong>
                        <span className="a-sub">{o.customer.phone}</span>
                      </td>
                      <td>
                        <FulfilmentTag f={o.fulfilment} />
                      </td>
                      <td className="num-col num">{o.totals.count}</td>
                      <td className="num-col num">{formatPrice(o.totals.total)}</td>
                      <td>
                        <StatusPill status={o.status as OrderStatus} />
                      </td>
                      <td className="a-table__action">
                        <AdvanceButton order={o} onDone={() => reload(true)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
                {orders.length > 1 && (
                  <tfoot>
                    <tr>
                      <td colSpan={5}>{orders.length} orders</td>
                      <td className="num-col num">{formatPrice(revenue)}</td>
                      <td colSpan={2} className="a-sub">
                        excl. cancelled
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
        </section>
      )}
    </>
  );
}
