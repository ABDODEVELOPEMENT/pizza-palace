import type { Fulfilment, OrderStatus } from '@/types';

/** Shared by the API (allowed transitions) and the UI (labels, progress steps). */
export const STATUS_LABEL: Record<OrderStatus, string> = {
  received: 'Received',
  preparing: 'Preparing',
  baking: 'In the oven',
  ready: 'Ready for pickup',
  out_for_delivery: 'Out for delivery',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const ALL_STATUSES = Object.keys(STATUS_LABEL) as OrderStatus[];

/** Statuses an order is still being worked on in. */
export const ACTIVE_STATUSES: OrderStatus[] = ['received', 'preparing', 'baking', 'ready', 'out_for_delivery'];

/** The happy path for a fulfilment type, in order. */
export function statusSteps(f: Fulfilment): OrderStatus[] {
  return ['received', 'preparing', 'baking', f === 'delivery' ? 'out_for_delivery' : 'ready', 'completed'];
}

/** The next step forward on the happy path, or null when the order is finished. */
export function nextStatus(current: OrderStatus, f: Fulfilment): OrderStatus | null {
  if (current === 'completed' || current === 'cancelled') return null;
  const steps = statusSteps(f);
  const i = steps.indexOf(current);
  return i >= 0 && i < steps.length - 1 ? steps[i + 1]! : null;
}

/** A move is allowed one step forward, or to "cancelled" from any unfinished state. */
export function canTransition(from: OrderStatus, to: OrderStatus, f: Fulfilment): boolean {
  if (from === 'completed' || from === 'cancelled') return false;
  if (to === 'cancelled') return true;
  return nextStatus(from, f) === to;
}
