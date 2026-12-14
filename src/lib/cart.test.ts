import { describe, expect, it } from 'vitest';
import { CRUSTS, PRODUCTS, SIZES, TOPPINGS } from '@/data/menu';
import {
  buildCartLine,
  cartReducer,
  computeTotals,
  DEFAULT_RULES,
  INITIAL_CART,
  unitPrice,
  validatePromo,
  type CartState,
  type PricingRules,
} from './cart';
import { formatPrice } from './format';

const pepperoni = PRODUCTS.find((p) => p.slug === 'pepperoni')!;
const garlicBread = PRODUCTS.find((p) => p.slug === 'garlic-bread')!;
const large = SIZES.find((s) => s.id === 'large')!;
const stuffed = CRUSTS.find((c) => c.id === 'stuffed')!;

describe('formatPrice', () => {
  it('shows dirhams, with decimals only when needed', () => {
    expect(formatPrice(7500)).toBe('75 DH');
    expect(formatPrice(7550)).toBe('75.50 DH');
    expect(formatPrice(199900)).toBe('1,999 DH');
  });
});

describe('pricing', () => {
  it('adds size delta, crust and toppings to the base price', () => {
    const price = unitPrice(pepperoni, { size: large, crust: stuffed, toppings: [TOPPINGS[0]!, TOPPINGS[2]!] });
    expect(price).toBe(pepperoni.price + large.delta + stuffed.price + TOPPINGS[0]!.price + TOPPINGS[2]!.price);
  });

  it('ignores configuration for non-customizable products', () => {
    expect(unitPrice(garlicBread)).toBe(garlicBread.price);
  });

  it('builds a stable key regardless of topping order', () => {
    const a = buildCartLine(pepperoni, 1, { size: large, crust: stuffed, toppings: [TOPPINGS[0]!, TOPPINGS[1]!] });
    const b = buildCartLine(pepperoni, 1, { size: large, crust: stuffed, toppings: [TOPPINGS[1]!, TOPPINGS[0]!] });
    expect(a.key).toBe(b.key);
  });
});

describe('cartReducer', () => {
  it('merges identical lines', () => {
    const line = buildCartLine(garlicBread);
    const s1 = cartReducer(INITIAL_CART, { type: 'add', line });
    const s2 = cartReducer(s1, { type: 'add', line });
    expect(s2.lines).toHaveLength(1);
    expect(s2.lines[0]!.quantity).toBe(2);
  });

  it('removes a line when quantity reaches zero', () => {
    const line = buildCartLine(garlicBread);
    const s1 = cartReducer(INITIAL_CART, { type: 'add', line });
    expect(cartReducer(s1, { type: 'setQty', key: line.key, quantity: 0 }).lines).toHaveLength(0);
  });
});

describe('computeTotals', () => {
  const withLines = (qty: number, extra: Partial<CartState> = {}): CartState => ({
    ...INITIAL_CART,
    lines: [{ ...buildCartLine(garlicBread), quantity: qty }],
    ...extra,
  });

  it('charges delivery below the free threshold and not above it', () => {
    expect(computeTotals(withLines(2)).deliveryFee).toBe(DEFAULT_RULES.deliveryFee);
    expect(computeTotals(withLines(10)).deliveryFee).toBe(0); // 200 DH ≥ 150 DH
  });

  it('never charges delivery for pickup', () => {
    expect(computeTotals(withLines(1, { fulfilment: 'pickup' })).deliveryFee).toBe(0);
  });

  it('has no tax line: menu prices are TTC', () => {
    const t = computeTotals(withLines(2));
    expect(t.tax).toBe(0);
    expect(t.total).toBe(t.subtotal + t.deliveryFee);
  });

  it('applies a valid promo code', () => {
    const t = computeTotals(withLines(2, { promo: 'WELCOME10' }));
    expect(t.discount).toBe(Math.round(garlicBread.price * 2 * 0.1));
  });

  it('rejects promos below their minimum subtotal, inactive or expired', () => {
    expect(validatePromo('PIZZA20', 1000).ok).toBe(false);
    expect(computeTotals(withLines(1, { promo: 'PIZZA20' })).discount).toBe(0);
    const rules: PricingRules = {
      ...DEFAULT_RULES,
      promos: [
        { code: 'OFF', label: '', percent: 10, active: false },
        { code: 'OLD', label: '', percent: 10, expiresAt: '2020-01-01' },
      ],
    };
    expect(validatePromo('OFF', 5000, rules).ok).toBe(false);
    expect(validatePromo('OLD', 5000, rules).ok).toBe(false);
  });

  it('reports how much is missing to reach a delivery minimum', () => {
    const rules: PricingRules = { ...DEFAULT_RULES, minOrder: 6000 };
    expect(computeTotals(withLines(1), rules).belowMinimum).toBe(6000 - garlicBread.price);
    expect(computeTotals(withLines(1, { fulfilment: 'pickup' }), rules).belowMinimum).toBe(0);
  });
});
