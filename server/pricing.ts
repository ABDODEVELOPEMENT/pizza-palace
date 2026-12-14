/**
 * Server-side order validation and pricing.
 *
 * The client's prices and totals are never trusted: every line is rebuilt from the menu using
 * only product ids and option ids, delivery fees and minimums come from the saved delivery
 * zones, promo codes from the saved promo list, and orders are refused outside opening hours.
 * Pure and framework-free so it can be unit-tested.
 */
import type { CartLine, Fulfilment, Product } from '@/types';
import { CRUSTS, PRODUCTS, SIZES, TOPPINGS } from '@/data/menu';
import { buildCartLine, computeTotals, findPromo, MAX_QTY, validatePromo } from '@/lib/cart';
import { isMoroccanPhone } from '@/lib/checkout';
import { DEFAULT_SETTINGS, openingStatus, rulesFor, type Settings } from '@/lib/settings';

export interface IncomingOrder {
  customer?: { name?: unknown; email?: unknown; phone?: unknown };
  fulfilment?: unknown;
  address?: { street?: unknown; apt?: unknown; zoneId?: unknown };
  storeId?: unknown;
  instructions?: unknown;
  payment?: unknown;
  promo?: unknown;
  items?: unknown;
}

export interface PricedOrder {
  customer: { name: string; email: string; phone: string };
  fulfilment: Fulfilment;
  /** Delivery address; `zone` is the quartier name at the time of the order. */
  address: { street: string; apt?: string; zoneId: string; zone: string } | null;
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
  settings: Settings = DEFAULT_SETTINGS,
  now: Date = new Date(),
): PriceResult {
  const errors: string[] = [];

  const status = openingStatus(settings.hours, now);
  if (!status.open) {
    const next = status.label.replace(/^Closed — opens/, 'We open').replace(/^Closed$/, 'Online ordering is paused');
    return { ok: false, errors: [`We're closed right now. ${next}.`] };
  }

  const name = str(input.customer?.name, 80);
  const email = str(input.customer?.email, 120);
  const phone = str(input.customer?.phone, 30);
  if (name.length < 2) errors.push('Name is required.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.push('A valid email is required.');
  if (!isMoroccanPhone(phone)) errors.push('A valid Moroccan phone number is required.');

  const fulfilment = input.fulfilment === 'pickup' ? 'pickup' : input.fulfilment === 'delivery' ? 'delivery' : null;
  if (!fulfilment) errors.push('Choose delivery or pickup.');

  let address: PricedOrder['address'] = null;
  let storeId = str(input.storeId, 40);
  const zoneId = str(input.address?.zoneId, 40);
  const zone = fulfilment === 'delivery' ? settings.delivery.zones.find((z) => z.id === zoneId && z.active) : undefined;

  if (fulfilment === 'delivery') {
    const street = str(input.address?.street, 160);
    const apt = str(input.address?.apt, 80) || undefined;
    if (!settings.delivery.enabled) errors.push('Delivery is not available right now — please choose pickup.');
    if (street.length < 4) errors.push('Street address is required.');
    if (!zone) errors.push('Choose your neighbourhood from the list.');
    else storeId = zone.branchId;
    address = { street, zoneId, zone: zone?.name ?? '', ...(apt ? { apt } : {}) };
  } else if (fulfilment === 'pickup' && !settings.branches.some((b) => b.id === storeId && b.pickup)) {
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
  const promoCode = typeof input.promo === 'string' && input.promo.trim() ? input.promo.trim().toUpperCase() : null;
  const promoRule = promoCode ? findPromo(promoCode, rulesFor(settings), now) : undefined;
  const rules = rulesFor(settings, zone, promoRule ?? null);
  const promo = promoCode && promoRule && validatePromo(promoCode, subtotal, rules).ok ? promoCode : null;

  if (errors.length || !fulfilment) return { ok: false, errors: [...new Set(errors)] };

  const t = computeTotals({ lines, promo, fulfilment }, rules);
  if (t.belowMinimum > 0) return { ok: false, errors: [`Delivery to ${zone?.name} needs a minimum order of ${rules.minOrder / 100} DH.`] };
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
      etaMinutes: fulfilment === 'delivery' ? settings.delivery.etaMinutes : 20,
    },
  };
}
