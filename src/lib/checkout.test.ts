import { describe, expect, it } from 'vitest';
import { PRODUCTS } from '@/data/menu';
import { buildCartLine } from './cart';
import { buildOrderPayload, EMPTY_CHECKOUT, storeForZip, validateCheckout, type CheckoutForm } from './checkout';
import { orderMode, submitOrder } from './orderService';

const valid: CheckoutForm = {
  ...EMPTY_CHECKOUT,
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '(212) 555-0100',
  street: '1 Main St',
  zip: '10001',
};

describe('validateCheckout', () => {
  it('accepts a complete delivery order', () => {
    expect(validateCheckout(valid)).toEqual({});
  });

  it('requires contact details', () => {
    const e = validateCheckout({ ...valid, name: '', email: 'nope', phone: '12' });
    expect(Object.keys(e).sort()).toEqual(['email', 'name', 'phone']);
  });

  it('rejects ZIP codes outside the delivery area', () => {
    expect(validateCheckout({ ...valid, zip: '90210' }).zip).toMatch(/deliver/);
  });

  it('does not require an address for pickup', () => {
    const e = validateCheckout({ ...valid, fulfilment: 'pickup', street: '', zip: '', payment: 'pay-at-pickup' });
    expect(e).toEqual({});
  });

  it('requires a payment option that matches the fulfilment', () => {
    expect(validateCheckout({ ...valid, payment: 'pay-at-pickup' }).payment).toBeDefined();
  });
});

describe('storeForZip', () => {
  it('routes a Brooklyn ZIP to the Brooklyn store', () => {
    expect(storeForZip('11201')?.id).toBe('brooklyn');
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

  it('labels results as demo when no API is configured', async () => {
    expect(orderMode).toBe('demo');
    const res = await submitOrder(buildOrderPayload(valid, lines, null, totals));
    expect(res.mode).toBe('demo');
    expect(res.id).toMatch(/^DEMO-/);
  });
});
