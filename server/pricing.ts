/**
 * Server-side order validation and pricing.
 *
 * The client's prices and totals are never trusted: every line is rebuilt from the menu data
 * using only product ids and option ids, and totals are recomputed with the same functions the
 * storefront uses. Pure and framework-free so it can be unit-tested.
 */
import type { CartLine, Fulfilment } from '@/types';
import type { Product } from '@/types';
import { CRUSTS, PRODUCTS, SIZES, TOPPINGS } from '@/data/menu';
import { LOCATIONS } from '@/data/site';
import { buildCartLine, computeTotals, MAX_QTY, PROMOS, validatePromo } from '@/lib/cart';
import { storeForZip } from '@/lib/checkout';

export interface IncomingOrder {
  customer?: { name?: unknown; email?: unknown; phone?: unknown };
  fulfilment?: unknown;
  address?: { street?: unknown; apt?: unknown; zip?: unknown };
  storeId?: unknown;
  instructions?: unknown;
  payment?: unknown;
  promo?: unknown;
  items?: unknown;
}

export interface PricedOrder {
  customer: { name: string; email: string; phone: string };
  fulfilment: Fulfilment;
  address: { street: string; apt?: string; zip: string } | null;
  storeId: string;
  instructions: string | null;
  payment: 'pay-on-delivery' | 'pay-at-pickup';
  promo: string | null;
  lines: CartLine[];
  totals: { subtotal: number; discount: number; deliveryFee: number; tax: number; total: number; count: number };
  etaMinutes: number;
}

export type PriceResult = { ok: true; order: PricedOrder } | { ok: false; errors: string[] };

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function priceOrder(
  input: IncomingOrder,
  unavailable: ReadonlySet<string> = new Set(),
  menu: readonly Product[] = PRODUCTS,
): PriceResult {
  const errors: string[] = [];

  const name = str(input.customer?.name, 80);
  const email = str(input.customer?.email, 120);
  const phone = str(input.customer?.phone, 30);
  if (name.length < 2) errors.push('Name is required.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.push('A valid email is required.');
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 11) errors.push('A valid phone number is required.');

  const fulfilment = input.fulfilment === 'pickup' ? 'pickup' : input.fulfilment === 'delivery' ? 'delivery' : null;
  if (!fulfilment) errors.push('Choose delivery or pickup.');

  let address: PricedOrder['address'] = null;
  let storeId = str(input.storeId, 40);
  if (fulfilment === 'delivery') {
    const street = str(input.address?.street, 120);
    const zip = str(input.address?.zip, 5);
    const apt = str(input.address?.apt, 40) || undefined;
    if (street.length < 4) errors.push('Street address is required.');
    const store = storeForZip(zip);
    if (!store) errors.push('We do not deliver to this ZIP code.');
    else storeId = store.id;
    address = { street, zip, ...(apt ? { apt } : {}) };
  } else if (fulfilment === 'pickup' && !LOCATIONS.some((l) => l.id === storeId)) {
    errors.push('Choose a pickup location.');
  }

  const payment = fulfilment === 'delivery' ? 'pay-on-delivery' : 'pay-at-pickup';
  if (input.payment !== payment) errors.push('Unsupported payment method.');

  // Rebuild every line from ids only.
  const lines: CartLine[] = [];
  const rawItems = Array.isArray(input.items) ? input.items.slice(0, 50) : [];
  if (rawItems.length === 0) errors.push('The order is empty.');
  for (const raw of rawItems as Array<Record<string, unknown>>) {
    const product = menu.find((p) => p.id === raw?.productId);
    if (!product) {
      errors.push('An item is no longer on the menu.');
      continue;
    }
    if (unavailable.has(product.id)) {
      errors.push(`${product.name} is sold out right now.`);
      continue;
    }
    const quantity = Number(raw.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) {
      errors.push(`Invalid quantity for ${product.name}.`);
      continue;
    }
    let config;
    if (product.customizable) {
      const c = (raw.config ?? {}) as { size?: unknown; crust?: unknown; toppings?: unknown };
      const size = SIZES.find((s) => s.id === (c.size ?? 'medium'));
      const crust = CRUSTS.find((x) => x.id === (c.crust ?? 'hand-tossed'));
      const toppingIds = Array.isArray(c.toppings) ? c.toppings : [];
      const toppings = TOPPINGS.filter((t) => toppingIds.includes(t.id));
      if (!size || !crust || toppings.length !== new Set(toppingIds).size) {
        errors.push(`Invalid options for ${product.name}.`);
        continue;
      }
      config = { size, crust, toppings };
    }
    lines.push(buildCartLine(product, quantity, config, str(raw.note, 140)));
  }

  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  let promo = typeof input.promo === 'string' && input.promo.trim() ? input.promo.trim().toUpperCase() : null;
  if (promo && (!PROMOS[promo] || !validatePromo(promo, subtotal).ok)) promo = null;

  if (errors.length || !fulfilment) return { ok: false, errors: [...new Set(errors)] };

  const t = computeTotals({ lines, promo, fulfilment });
  return {
    ok: true,
    order: {
      customer: { name, email, phone },
      fulfilment,
      address,
      storeId,
      instructions: str(input.instructions, 300) || null,
      payment,
      promo,
      lines,
      totals: { subtotal: t.subtotal, discount: t.discount, deliveryFee: t.deliveryFee, tax: t.tax, total: t.total, count: t.count },
      etaMinutes: fulfilment === 'delivery' ? 35 : 20,
    },
  };
}
