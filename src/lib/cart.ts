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
  /** The promo's terms as confirmed by the restaurant (the server re-checks at checkout). */
  promoRule?: PromoRule | null;
  fulfilment: Fulfilment;
  /** Delivery neighbourhood (quartier) chosen by the guest. */
  zoneId?: string | null;
}

export type CartAction =
  | { type: 'add'; line: CartLine }
  | { type: 'setQty'; key: string; quantity: number }
  | { type: 'remove'; key: string }
  | { type: 'clear' }
  | { type: 'applyPromo'; code: string; rule?: PromoRule }
  | { type: 'removePromo' }
  | { type: 'setFulfilment'; value: Fulfilment }
  | { type: 'setZone'; zoneId: string | null };

export const MAX_QTY = 25;
export const INITIAL_CART: CartState = { lines: [], promo: null, promoRule: null, fulfilment: 'delivery', zoneId: null };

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
      return { ...state, lines: [], promo: null, promoRule: null };
    case 'applyPromo':
      return { ...state, promo: action.code.trim().toUpperCase(), promoRule: action.rule ?? null };
    case 'removePromo':
      return { ...state, promo: null, promoRule: null };
    case 'setFulfilment':
      return { ...state, fulfilment: action.value };
    case 'setZone':
      return { ...state, zoneId: action.zoneId };
  }
}

// ---------------------------------------------------------------------------
// Totals
// ---------------------------------------------------------------------------

export interface PromoRule {
  code: string;
  label: string;
  percent: number;
  /** Minimum subtotal in centimes. */
  minSubtotal?: number;
  active?: boolean;
  /** ISO date (inclusive) after which the code stops working. */
  expiresAt?: string;
}

/**
 * Everything that turns a cart into a total. The defaults apply until the restaurant's own
 * settings load; the server always prices orders with the saved settings.
 * Prices are TTC (VAT included), so there is no tax line.
 */
export interface PricingRules {
  deliveryFee: number;
  /** Orders at or above this (after discount) deliver free. null = never free. */
  freeDeliveryThreshold: number | null;
  /** Minimum order for delivery (after discount). 0 = none. */
  minOrder: number;
  promos: PromoRule[];
}

export const DEFAULT_RULES: PricingRules = {
  deliveryFee: 1500,
  freeDeliveryThreshold: 15000,
  minOrder: 0,
  promos: [
    { code: 'WELCOME10', label: '10% off your order', percent: 10 },
    { code: 'PIZZA20', label: '20% off orders over 300 DH', percent: 20, minSubtotal: 30000 },
  ],
};

export type PromoResult = { ok: true; promo: PromoRule } | { ok: false; reason: string };

export function findPromo(code: string, rules: PricingRules = DEFAULT_RULES, today = new Date()): PromoRule | undefined {
  const c = code.trim().toUpperCase();
  const iso = today.toISOString().slice(0, 10);
  return rules.promos.find((p) => p.code === c && p.active !== false && (!p.expiresAt || p.expiresAt >= iso));
}

export function validatePromo(code: string, subtotal: number, rules: PricingRules = DEFAULT_RULES): PromoResult {
  const promo = findPromo(code, rules);
  if (!promo) return { ok: false, reason: 'This promo code is not valid' };
  if (promo.minSubtotal && subtotal < promo.minSubtotal)
    return { ok: false, reason: `Requires a minimum order of ${promo.minSubtotal / 100} DH` };
  return { ok: true, promo };
}

export function computeTotals(state: CartState, rules: PricingRules = DEFAULT_RULES) {
  const subtotal = state.lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const count = state.lines.reduce((s, l) => s + l.quantity, 0);
  const check = state.promo ? validatePromo(state.promo, subtotal, rules) : null;
  const promoValid = !!check?.ok;
  const discount = check?.ok ? Math.round((subtotal * check.promo.percent) / 100) : 0;
  const discounted = subtotal - discount;

  const isDelivery = state.fulfilment === 'delivery';
  const threshold = rules.freeDeliveryThreshold;
  const freeDelivery = threshold !== null && discounted >= threshold;
  const deliveryFee = isDelivery && count > 0 && !freeDelivery ? rules.deliveryFee : 0;
  const awayFromFree = threshold === null ? 0 : Math.max(0, threshold - discounted);
  const belowMinimum = isDelivery && count > 0 && discounted < rules.minOrder ? rules.minOrder - discounted : 0;

  return {
    count,
    subtotal,
    discount,
    promoValid,
    deliveryFee,
    /** Always 0: menu prices include VAT. Kept so stored orders keep the same shape. */
    tax: 0,
    total: discounted + deliveryFee,
    awayFromFree,
    freeDeliveryProgress: threshold ? Math.min(1, discounted / threshold) : 0,
    hasFreeDelivery: threshold !== null,
    /** Centimes still needed to reach the delivery minimum (0 when met). */
    belowMinimum,
  };
}
