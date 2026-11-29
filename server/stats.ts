import type { OrderStatus } from '@/types';
import { ACTIVE_STATUSES } from '@/lib/orderStatus';
import type { OrderRow } from './db';

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Dashboard figures, computed from real orders only. Cancelled orders don't count as revenue. */
export function computeStats(orders: OrderRow[], now = new Date(), days = 14) {
  const todayKey = dayKey(now);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yKey = dayKey(yesterday);

  const series = new Map<string, { date: string; revenue: number; orders: number }>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const k = dayKey(d);
    series.set(k, { date: k, revenue: 0, orders: 0 });
  }

  const byStatus = {} as Record<OrderStatus, number>;
  const products = new Map<string, { name: string; quantity: number; revenue: number }>();
  let today = { orders: 0, revenue: 0 };
  let prev = { orders: 0, revenue: 0 };
  let delivery = 0;
  let pickup = 0;

  for (const o of orders) {
    const k = dayKey(new Date(o.createdAt));
    if (ACTIVE_STATUSES.includes(o.status)) byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
    if (o.status === 'cancelled') continue;
    const s = series.get(k);
    if (s) {
      s.revenue += o.totals.total;
      s.orders++;
    }
    if (k === todayKey) today = { orders: today.orders + 1, revenue: today.revenue + o.totals.total };
    if (k === yKey) prev = { orders: prev.orders + 1, revenue: prev.revenue + o.totals.total };
    if (o.fulfilment === 'delivery') delivery++;
    else pickup++;
    for (const l of o.lines) {
      const p = products.get(l.productId) ?? { name: l.name, quantity: 0, revenue: 0 };
      p.quantity += l.quantity;
      p.revenue += l.unitPrice * l.quantity;
      products.set(l.productId, p);
    }
  }

  const period = [...series.values()];
  const periodRevenue = period.reduce((s, d) => s + d.revenue, 0);
  const periodOrders = period.reduce((s, d) => s + d.orders, 0);

  return {
    today: { ...today, averageTicket: today.orders ? Math.round(today.revenue / today.orders) : 0 },
    yesterday: prev,
    active: ACTIVE_STATUSES.reduce((s, st) => s + (byStatus[st] ?? 0), 0),
    byStatus,
    period: { days, revenue: periodRevenue, orders: periodOrders, averageTicket: periodOrders ? Math.round(periodRevenue / periodOrders) : 0 },
    series: period,
    fulfilmentMix: { delivery, pickup },
    topProducts: [...products.entries()]
      .map(([id, p]) => ({ id, ...p }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5),
  };
}

export type Stats = ReturnType<typeof computeStats>;
