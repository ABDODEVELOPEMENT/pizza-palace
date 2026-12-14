import { useId, useState, type MouseEvent, type ReactNode } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import type { Fulfilment, OrderStatus } from '@/types';
import { nextStatus, STATUS_LABEL } from '@/lib/orderStatus';
import { cn, formatPrice } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import { setOrderStatus, type OrderRow, type Stats } from './api';

export function StatusPill({ status }: { status: OrderStatus }) {
  return (
    <span className={cn('pill', `pill--${status}`)}>
      <span className="pill__dot" aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}

const ADVANCE_LABEL: Partial<Record<OrderStatus, string>> = {
  preparing: 'Start preparing',
  baking: 'Into the oven',
  ready: 'Mark ready',
  out_for_delivery: 'Send out',
  completed: 'Complete',
};

/** One-click "move to the next step" — the main action in a kitchen. */
export function AdvanceButton({
  order,
  onDone,
  size = 'sm',
}: {
  order: Pick<OrderRow, 'id' | 'status' | 'fulfilment'>;
  onDone: (o: OrderRow) => void;
  size?: 'sm' | 'md';
}) {
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);
  const next = nextStatus(order.status, order.fulfilment);
  if (!next) return null;
  const go = async (e: MouseEvent) => {
    e.stopPropagation();
    setBusy(true);
    try {
      const updated = await setOrderStatus(order.id, next);
      onDone(updated);
      notify(`${order.id} → ${STATUS_LABEL[next]}`);
    } catch (err) {
      notify((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" className={cn('a-btn a-btn--primary', size === 'sm' && 'a-btn--sm')} onClick={go} disabled={busy}>
      {busy ? <Loader2 size={14} className="spin" /> : null}
      {ADVANCE_LABEL[next]} {!busy && <ArrowRight size={14} />}
    </button>
  );
}

export const relTime = (iso: string, now = Date.now()) => {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export function FulfilmentTag({ f }: { f: Fulfilment }) {
  return <span className={cn('ftag', `ftag--${f}`)}>{f === 'delivery' ? 'Delivery' : 'Pickup'}</span>;
}

export function Kpi({ label, value, delta, hint }: { label: string; value: string; delta?: number | null; hint?: string }) {
  return (
    <div className="kpi">
      <span className="kpi__label">{label}</span>
      <strong className="kpi__value num">{value}</strong>
      {delta !== undefined && delta !== null ? (
        <span className={cn('kpi__delta', delta > 0 ? 'is-up' : delta < 0 ? 'is-down' : '')}>
          {delta > 0 ? '▲' : delta < 0 ? '▼' : '—'} {Math.abs(delta)}% vs yesterday
        </span>
      ) : (
        hint && <span className="kpi__delta">{hint}</span>
      )}
    </div>
  );
}

const niceMax = (v: number) => {
  if (v <= 0) return 1000;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
};

const dayLabel = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const axisMoney = (cents: number) => {
  const d = cents / 100;
  return d >= 10000 ? `${Math.round(d / 1000)}K DH` : `${d.toLocaleString('en-US')} DH`;
};

/**
 * Daily revenue, one series → no legend (the title names it). Columns ≤ 24px, 4px rounded top,
 * hairline grid, per-column hover tooltip, and a visually hidden table for screen readers.
 */
export function RevenueChart({ series }: { series: Stats['series'] }) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = 240;
  const pad = { top: 16, right: 8, bottom: 28, left: 56 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;
  const max = niceMax(Math.max(...series.map((s) => s.revenue)));
  const ticks = [0, max / 2, max];
  const band = innerW / series.length;
  const barW = Math.min(24, band * 0.6);
  const y = (v: number) => pad.top + innerH - (v / max) * innerH;
  const h = hover !== null ? series[hover] : null;

  return (
    <figure className="chart" aria-labelledby={`${id}-cap`}>
      <figcaption id={`${id}-cap`} className="sr-only">
        Revenue per day for the last {series.length} days
      </figcaption>
      <div className="chart__wrap" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-hidden className="chart__svg">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} className="chart__grid" />
              <text x={pad.left - 10} y={y(t)} className="chart__tick" textAnchor="end" dominantBaseline="middle">
                {axisMoney(t)}
              </text>
            </g>
          ))}
          {series.map((s, i) => {
            const cx = pad.left + band * i + band / 2;
            const top = y(s.revenue);
            const bh = pad.top + innerH - top;
            const r = Math.min(4, bh);
            const x = cx - barW / 2;
            const base = pad.top + innerH;
            // Rounded data-end (top), square at the baseline.
            const d =
              bh <= 0
                ? ''
                : `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${base} Z`;
            const showLabel = i === 0 || i === series.length - 1 || i % 3 === 0;
            return (
              <g key={s.date} onMouseEnter={() => setHover(i)}>
                <rect x={pad.left + band * i} y={pad.top} width={band} height={innerH} fill="transparent" />
                {d && <path d={d} className={cn('chart__bar', hover === i && 'is-hover')} />}
                {showLabel && (
                  <text x={cx} y={H - 8} className="chart__tick" textAnchor="middle">
                    {dayLabel(s.date)}
                  </text>
                )}
              </g>
            );
          })}
          <line x1={pad.left} x2={W - pad.right} y1={pad.top + innerH} y2={pad.top + innerH} className="chart__axis" />
        </svg>
        {h && hover !== null && (
          <div className="chart__tip" style={{ left: `${((pad.left + band * hover + band / 2) / W) * 100}%` }} role="status">
            <strong>{dayLabel(h.date)}</strong>
            <span className="num">{formatPrice(h.revenue)}</span>
            <span>
              {h.orders} {h.orders === 1 ? 'order' : 'orders'}
            </span>
          </div>
        )}
      </div>
      <table className="sr-only">
        <thead>
          <tr>
            <th>Day</th>
            <th>Revenue</th>
            <th>Orders</th>
          </tr>
        </thead>
        <tbody>
          {series.map((s) => (
            <tr key={s.date}>
              <td>{dayLabel(s.date)}</td>
              <td>{formatPrice(s.revenue)}</td>
              <td>{s.orders}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="a-empty">
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="a-error" role="alert">
      <span>{message}</span>
      <button type="button" className="a-btn a-btn--sm" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
