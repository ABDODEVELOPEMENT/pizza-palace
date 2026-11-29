import type { CartLine, CrustOption, Fulfilment, Product, SizeOption, Topping } from '@/types';
import { CRUSTS, SIZES } from '@/data/menu';

// ---------------------------------------------------------------------------
// Pricing
// ---------------------------------------------------------------------------

export interface PizzaConfig {
  size: SizeOption;
  crust: CrustOption;
  toppings: Topping[];
}

export const DEFAULT_SIZE = SIZES[1]!;
export const DEFAULT_CRUST = CRUSTS[1]!;

export function unitPrice(product: Product, config?: PizzaConfig): number {
  if (!product.customizable || !config) return product.price;
  const toppings = config.toppings.reduce((s, t) => s + t.price, 0);
  return product.price + config.size.delta + config.crust.price + toppings;
}

export function buildCartLine(product: Product, quantity = 1, config?: PizzaConfig, note?: string): CartLine {
  const cleanNote = note?.trim().slice(0, 140) || undefined;
  const cfg = product.customizable ? (config ?? { size: DEFAULT_SIZE, crust: DEFAULT_CRUST, toppings: [] }) : undefined;
  const details = cfg
    ? [
        `Size: ${cfg.size.label} ${cfg.size.inches}"`,
        `Crust: ${cfg.crust.label}`,
        ...(cfg.toppings.length ? [`+ ${cfg.toppings.map((t) => t.label).join(', ')}`] : []),
      ]
    : [];
  // Lines with a different kitchen note must stay separate, so the note is part of the key.
  const key = [
    ...(cfg ? [product.id, cfg.size.id, cfg.crust.id, ...cfg.toppings.map((t) => t.id).sort()] : [product.id]),
    ...(cleanNote ? [`note:${cleanNote.toLowerCase()}`] : []),
  ].join('|');

  return {
    key,
    productId: product.id,
    name: product.name,
    image: product.image,
    unitPrice: unitPrice(product, cfg),
    quantity,
    details,
    ...(cleanNote ? { note: cleanNote } : {}),
    ...(cfg ? { config: { size: cfg.size.id, crust: cfg.crust.id, toppings: cfg.toppings.map((t) => t.id).sort() } } : {}),
  };
}

// ---------------------------------------------------------------------------
// Cart state
// ---------------------------------------------------------------------------

export interface CartState {
  lines: CartLine[];
  promo: string | null;
  fulfilment: Fulfilment;
}

export type CartAction =
  | { type: 'add'; line: CartLine }
  | { type: 'setQty'; key: string; quantity: number }
  | { type: 'remove'; key: string }
  | { type: 'clear' }
  | { type: 'applyPromo'; code: string }
  | { type: 'removePromo' }
  | { type: 'setFulfilment'; value: Fulfilment };

export const MAX_QTY = 25;
export const INITIAL_CART: CartState = { lines: [], promo: null, fulfilment: 'delivery' };

export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'add': {
      const found = state.lines.some((l) => l.key === action.line.key);
      const lines = found
        ? state.lines.map((l) =>
            l.key === action.line.key ? { ...l, quantity: Math.min(MAX_QTY, l.quantity + action.line.quantity) } : l,
          )
        : [...state.lines, action.line];
      return { ...state, lines };
    }
    case 'setQty':
      return {
        ...state,
        lines:
          action.quantity <= 0
            ? state.lines.filter((l) => l.key !== action.key)
            : state.lines.map((l) => (l.key === action.key ? { ...l, quantity: Math.min(MAX_QTY, action.quantity) } : l)),
      };
    case 'remove':
      return { ...state, lines: state.lines.filter((l) => l.key !== action.key) };
    case 'clear':
      return { ...state, lines: [], promo: null };
    case 'applyPromo':
      return { ...state, promo: action.code.toUpperCase() };
    case 'removePromo':
      return { ...state, promo: null };
    case 'setFulfilment':
      return { ...state, fulfilment: action.value };
  }
}

// ---------------------------------------------------------------------------
// Totals
// ---------------------------------------------------------------------------

export const PROMOS: Record<string, { label: string; percent: number; minSubtotal?: number }> = {
  WELCOME10: { label: '10% off your order', percent: 10 },
  PIZZA20: { label: '20% off orders over $40', percent: 20, minSubtotal: 4000 },
};

export const DELIVERY_FEE = 299;
export const FREE_DELIVERY_THRESHOLD = 2500;
export const TAX_RATE = 0.07;

export type PromoResult = { ok: true } | { ok: false; reason: string };

export function validatePromo(code: string, subtotal: number): PromoResult {
  const promo = PROMOS[code.trim().toUpperCase()];
  if (!promo) return { ok: false, reason: 'This promo code is not valid' };
  if (promo.minSubtotal && subtotal < promo.minSubtotal)
    return { ok: false, reason: `Requires a minimum subtotal of $${promo.minSubtotal / 100}` };
  return { ok: true };
}

export function computeTotals(state: CartState) {
  const subtotal = state.lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const count = state.lines.reduce((s, l) => s + l.quantity, 0);
  const promo = state.promo ? PROMOS[state.promo] : undefined;
  const promoValid = !!promo && validatePromo(state.promo!, subtotal).ok;
  const discount = promoValid ? Math.round((subtotal * promo!.percent) / 100) : 0;
  const discounted = subtotal - discount;

  const isDelivery = state.fulfilment === 'delivery';
  const freeDelivery = discounted >= FREE_DELIVERY_THRESHOLD;
  const deliveryFee = isDelivery && count > 0 && !freeDelivery ? DELIVERY_FEE : 0;
  const tax = Math.round(discounted * TAX_RATE);
  const awayFromFree = Math.max(0, FREE_DELIVERY_THRESHOLD - discounted);

  return {
    count,
    subtotal,
    discount,
    promoValid,
    deliveryFee,
    tax,
    total: discounted + deliveryFee + tax,
    awayFromFree,
    freeDeliveryProgress: Math.min(1, discounted / FREE_DELIVERY_THRESHOLD),
  };
}
