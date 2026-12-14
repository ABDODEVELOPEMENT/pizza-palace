import type { Fulfilment, OrderStatus } from '@/types';
import type { OrderPayload } from './checkout';
import { findPromo, type PromoRule } from './cart';
import { DEFAULT_SETTINGS, rulesFor } from './settings';

/**
 * Order submission.
 *
 * - If `VITE_ORDER_API_URL` is set, the order is POSTed there and only a 2xx response
 *   with an order id counts as success.
 * - Otherwise the site runs in **demo mode**: nothing is sent, no payment is taken, and the
 *   confirmation screen says so explicitly. We never pretend an order reached a kitchen.
 */
export type OrderMode = 'live' | 'demo';

export interface OrderResult {
  id: string;
  mode: OrderMode;
  etaMinutes: number;
  placedAt: string;
  payload: OrderPayload;
  /** Total confirmed by the server (cents). Undefined in demo mode. */
  serverTotal?: number;
}

export class OrderError extends Error {}

const API_URL = (import.meta.env.VITE_ORDER_API_URL as string | undefined)?.trim();

export const orderMode: OrderMode = API_URL ? 'live' : 'demo';

/** Base of the restaurant API (e.g. /api), derived from the orders URL. Undefined in demo mode. */
export const API_BASE = API_URL?.replace(/\/orders$/, '');

export async function submitOrder(payload: OrderPayload, signal?: AbortSignal): Promise<OrderResult> {
  const eta = payload.fulfilment === 'delivery' ? 35 : 20;

  if (!API_URL) {
    // Demo mode: short delay so the loading state is visible, then an explicitly labelled demo result.
    await new Promise((r) => setTimeout(r, 700));
    return {
      id: `DEMO-${Date.now().toString(36).toUpperCase().slice(-5)}`,
      mode: 'demo',
      etaMinutes: eta,
      placedAt: new Date().toISOString(),
      payload,
    };
  }

  let res: Response;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal,
    });
  } catch {
    throw new OrderError('We could not reach the restaurant. Check your connection and try again.');
  }

  if (!res.ok) {
    const message = await res
      .json()
      .then((b: { message?: string }) => b.message)
      .catch(() => undefined);
    throw new OrderError(message ?? `The restaurant could not accept this order (error ${res.status}).`);
  }

  const body = (await res.json().catch(() => ({}))) as { id?: string; etaMinutes?: number; total?: number };
  if (!body.id) throw new OrderError('The order was not confirmed by the restaurant. Please call us to check.');

  return { id: body.id, mode: 'live', etaMinutes: body.etaMinutes ?? eta, placedAt: new Date().toISOString(), payload, serverTotal: body.total };
}

/**
 * Asks the restaurant whether a promo code exists and is active. Returns its terms, or null.
 * The minimum-order condition is checked by the caller against the current cart.
 */
export async function checkPromo(code: string): Promise<PromoRule | null> {
  if (!API_BASE) return findPromo(code, rulesFor(DEFAULT_SETTINGS)) ?? null;
  const res = await fetch(`${API_BASE}/promo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  }).catch(() => null);
  if (!res) throw new OrderError('We could not check this code. Check your connection and try again.');
  if (res.status === 404) return null;
  if (!res.ok) throw new OrderError('We could not check this code right now. Please try again.');
  return (await res.json()) as PromoRule;
}

const LAST_ORDER_KEY = 'pizza-palace:last-order';

export function saveLastOrder(o: OrderResult) {
  try {
    sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(o));
  } catch {
    /* ignore */
  }
}

export function loadLastOrder(): OrderResult | null {
  try {
    const raw = sessionStorage.getItem(LAST_ORDER_KEY);
    return raw ? (JSON.parse(raw) as OrderResult) : null;
  } catch {
    return null;
  }
}

export interface PublicOrderStatus {
  id: string;
  status: OrderStatus;
  fulfilment: Fulfilment;
  etaMinutes: number;
  createdAt: string;
  events: { status: OrderStatus; at: string }[];
}


/** Live status from the API (only meaningful in live mode). */
export async function fetchOrderStatus(id: string, signal?: AbortSignal): Promise<PublicOrderStatus | null> {
  if (!API_URL) return null;
  const res = await fetch(`${API_URL}/${encodeURIComponent(id)}/status`, { signal });
  return res.ok ? ((await res.json()) as PublicOrderStatus) : null;
}
