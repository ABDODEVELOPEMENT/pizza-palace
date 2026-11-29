import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { formatPrice } from '@/lib/format';
import { useApi, type Customer } from './api';
import { EmptyState, LoadError, relTime } from './ui';

export default function Customers() {
  const { data, error, reload } = useApi<{ customers: Customer[] }>('/admin/customers', 60_000);
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (data?.customers ?? []).filter((c) => !t || `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(t));
  }, [data, q]);

  if (error && !data) return <LoadError message={error} onRetry={() => reload()} />;

  return (
    <>
      <div className="a-head">
        <div>
          <p className="a-head__eyebrow">Customers</p>
          <h1>{data ? `${data.customers.length} people have ordered` : 'Customers'}</h1>
        </div>
        <label className="a-search">
          <Search size={15} aria-hidden />
          <span className="sr-only">Search customers</span>
          <input type="search" placeholder="Name, email, phone" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      <section className="a-card a-card--flush">
        {data && list.length === 0 ? (
          <EmptyState title={q ? 'No customer matches that search.' : 'No customers yet.'}>
            {!q && 'Customers appear here after their first order.'}
          </EmptyState>
        ) : (
          <div className="a-table-wrap">
            <table className="a-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th className="num-col">Orders</th>
                  <th className="num-col">Spent</th>
                  <th>Last order</th>
                  <th>Customer since</th>
                </tr>
              </thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.email}>
                    <td>
                      <strong>{c.name}</strong>
                      <a className="a-sub a-link" href={`mailto:${c.email}`}>
                        {c.email}
                      </a>
                    </td>
                    <td className="num">{c.phone}</td>
                    <td className="num-col num">
                      <Link className="a-link" to={`/admin/orders?status=&range=all&q=${encodeURIComponent(c.email)}`} title="See all orders">
                        {c.orders}
                      </Link>
                    </td>
                    <td className="num-col num">{formatPrice(c.spent)}</td>
                    <td>{relTime(c.lastOrder)}</td>
                    <td>{new Date(c.firstOrder).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <p className="a-footnote">Contact details are collected only to fulfil orders. Don&apos;t use them for marketing without consent.</p>
    </>
  );
}
