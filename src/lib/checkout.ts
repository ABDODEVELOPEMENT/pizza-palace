import type { CartLine, Fulfilment, Location } from '@/types';
import { LOCATIONS } from '@/data/site';

export type PaymentMethod = 'pay-on-delivery' | 'pay-at-pickup';

export interface CheckoutForm {
  name: string;
  email: string;
  phone: string;
  fulfilment: Fulfilment;
  street: string;
  apt: string;
  zip: string;
  storeId: string;
  instructions: string;
  payment: PaymentMethod;
}

export type CheckoutErrors = Partial<Record<keyof CheckoutForm, string>>;

export const EMPTY_CHECKOUT: CheckoutForm = {
  name: '',
  email: '',
  phone: '',
  fulfilment: 'delivery',
  street: '',
  apt: '',
  zip: '',
  storeId: LOCATIONS[0]!.id,
  instructions: '',
  payment: 'pay-on-delivery',
};

/** Returns the store that delivers to a ZIP code, if any. */
export function storeForZip(zip: string): Location | undefined {
  return LOCATIONS.find((l) => l.zips.includes(zip.trim()));
}

export function validateCheckout(f: CheckoutForm): CheckoutErrors {
  const e: CheckoutErrors = {};
  if (f.name.trim().length < 2) e.name = 'Please enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = 'Please enter a valid email address.';
  const digits = f.phone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 11) e.phone = 'Please enter a 10-digit phone number.';

  if (f.fulfilment === 'delivery') {
    if (f.street.trim().length < 4) e.street = 'Please enter your street address.';
    if (!/^\d{5}$/.test(f.zip.trim())) e.zip = 'Please enter a 5-digit ZIP code.';
    else if (!storeForZip(f.zip)) e.zip = "We don't deliver to this ZIP yet — choose pickup instead.";
    if (f.payment !== 'pay-on-delivery') e.payment = 'Choose a payment option for delivery.';
  } else {
    if (!LOCATIONS.some((l) => l.id === f.storeId)) e.storeId = 'Please choose a pickup location.';
    if (f.payment !== 'pay-at-pickup') e.payment = 'Choose a payment option for pickup.';
  }
  return e;
}

export interface OrderPayload {
  customer: { name: string; email: string; phone: string };
  fulfilment: Fulfilment;
  address?: { street: string; apt?: string; zip: string };
  storeId: string;
  instructions?: string;
  payment: PaymentMethod;
  promo: string | null;
  items: Array<Pick<CartLine, 'productId' | 'name' | 'quantity' | 'unitPrice' | 'details' | 'note' | 'config'>>;
  /** Client-side totals in cents — the server must recompute and is the source of truth. */
  clientTotals: { subtotal: number; discount: number; deliveryFee: number; tax: number; total: number };
}

export function buildOrderPayload(
  f: CheckoutForm,
  lines: CartLine[],
  promo: string | null,
  totals: OrderPayload['clientTotals'],
): OrderPayload {
  const delivery = f.fulfilment === 'delivery';
  return {
    customer: { name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim() },
    fulfilment: f.fulfilment,
    ...(delivery ? { address: { street: f.street.trim(), apt: f.apt.trim() || undefined, zip: f.zip.trim() } } : {}),
    storeId: delivery ? (storeForZip(f.zip)?.id ?? f.storeId) : f.storeId,
    instructions: f.instructions.trim() || undefined,
    payment: f.payment,
    promo,
    items: lines.map(({ productId, name, quantity, unitPrice, details, note, config }) => ({
      productId,
      name,
      quantity,
      unitPrice,
      details,
      note,
      config,
    })),
    clientTotals: totals,
  };
}
