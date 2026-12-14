import { describe, expect, it } from 'vitest';
import { PRODUCTS } from '@/data/menu';
import { buildCartLine } from './cart';
import { buildOrderPayload, EMPTY_CHECKOUT, validateCheckout, type CheckoutForm, type CheckoutOptions } from './checkout';
import { orderMode, submitOrder } from './orderService';

const valid: CheckoutForm = {
  ...EMPTY_CHECKOUT,
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '06 12 34 56 78',
  street: '12 Rue Atlas',
  zoneId: 'z-maarif',
  storeId: 'main',
};

const options: CheckoutOptions = {
  deliveryEnabled: true,
  zones: [
    { id: 'z-maarif', active: true },
    { id: 'z-old', active: false },
  ],
  branches: [{ id: 'main', pickup: true }],
};

describe('validateCheckout', () => {
  it('accepts a complete delivery order', () => {
    expect(validateCheckout(valid, options)).toEqual({});
  });

  it('requires contact details', () => {
    const e = validateCheckout({ ...valid, name: '', email: 'nope', phone: '12' }, options);
    expect(Object.keys(e).sort()).toEqual(['email', 'name', 'phone']);
  });

  it('requires an active delivery neighbourhood', () => {
    expect(validateCheckout({ ...valid, zoneId: '' }, options).zoneId).toBeDefined();
    expect(validateCheckout({ ...valid, zoneId: 'z-old' }, options).zoneId).toBeDefined();
  });

  it('refuses delivery while the restaurant has it switched off', () => {
    expect(validateCheckout(valid, { ...options, deliveryEnabled: false }).fulfilment).toMatch(/pickup/);
  });

  it('does not require an address for pickup', () => {
    const e = validateCheckout({ ...valid, fulfilment: 'pickup', street: '', zoneId: '', payment: 'pay-at-pickup' }, options);
    expect(e).toEqual({});
  });

  it('requires a payment option that matches the fulfilment', () => {
    expect(validateCheckout({ ...valid, payment: 'pay-at-pickup' }, options).payment).toBeDefined();
  });
});

describe('order payload & service', () => {
  const lines = [buildCartLine(PRODUCTS[0]!, 2, undefined, '  extra crispy  ')];
  const totals = { subtotal: 1, discount: 0, deliveryFee: 0, tax: 0, total: 1 };

  it('keeps kitchen notes trimmed and omits the address for pickup', () => {
    const p = buildOrderPayload({ ...valid, fulfilment: 'pickup', payment: 'pay-at-pickup' }, lines, null, totals);
    expect(p.items[0]!.note).toBe('extra crispy');
    expect(p.address).toBeUndefined();
  });

  it('sends delivery orders to the branch that serves the neighbourhood', () => {
    const p = buildOrderPayload(valid, lines, null, totals, { id: 'z-maarif', branchId: 'north' });
    expect(p.address?.zoneId).toBe('z-maarif');
    expect(p.storeId).toBe('north');
  });

  it('labels results as demo when no API is configured', async () => {
    expect(orderMode).toBe('demo');
    const res = await submitOrder(buildOrderPayload(valid, lines, null, totals));
    expect(res.mode).toBe('demo');
    expect(res.id).toMatch(/^DEMO-/);
  });
});
