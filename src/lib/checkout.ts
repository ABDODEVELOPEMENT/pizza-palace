import type { CartLine, Fulfilment } from '@/types';
import type { Branch, DeliveryZone } from './settings';

export type PaymentMethod = 'pay-on-delivery' | 'pay-at-pickup';

export interface CheckoutForm {
  name: string;
  email: string;
  phone: string;
  fulfilment: Fulfilment;
  street: string;
  apt: string;
  /** Delivery neighbourhood (quartier). */
  zoneId: string;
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
  zoneId: '',
  storeId: '',
  instructions: '',
  payment: 'pay-on-delivery',
};

/** Moroccan landline or mobile: 05/06/07 + 8 digits, optionally written with +212 or 00212. */
export function isMoroccanPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return /^(0[5-7]\d{8}|212[5-7]\d{8}|00212[5-7]\d{8})$/.test(digits);
}

/** What the restaurant currently offers — from its saved settings. */
export interface CheckoutOptions {
  deliveryEnabled: boolean;
  zones: Pick<DeliveryZone, 'id' | 'active'>[];
  branches: Pick<Branch, 'id' | 'pickup'>[];
}

export function validateCheckout(f: CheckoutForm, o: CheckoutOptions): CheckoutErrors {
  const e: CheckoutErrors = {};
  if (f.name.trim().length < 2) e.name = 'Please enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = 'Please enter a valid email address.';
  if (!isMoroccanPhone(f.phone)) e.phone = 'Please enter a valid Moroccan phone number (06 12 34 56 78).';

  if (f.fulfilment === 'delivery') {
    if (f.street.trim().length < 4) e.street = 'Please enter your street address.';
    if (!o.deliveryEnabled) e.fulfilment = 'Delivery is not available right now — please choose pickup.';
    else if (!o.zones.some((z) => z.id === f.zoneId && z.active)) e.zoneId = 'Please choose your neighbourhood.';
    if (f.payment !== 'pay-on-delivery') e.payment = 'Choose a payment option for delivery.';
  } else {
    if (!o.branches.some((b) => b.id === f.storeId && b.pickup)) e.storeId = 'Please choose a pickup location.';
    if (f.payment !== 'pay-at-pickup') e.payment = 'Choose a payment option for pickup.';
  }
  return e;
}

export interface OrderPayload {
  customer: { name: string; email: string; phone: string };
  fulfilment: Fulfilment;
  address?: { street: string; apt?: string; zoneId: string };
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
  zone?: Pick<DeliveryZone, 'id' | 'branchId'>,
): OrderPayload {
  const delivery = f.fulfilment === 'delivery';
  return {
    customer: { name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim() },
    fulfilment: f.fulfilment,
    ...(delivery ? { address: { street: f.street.trim(), apt: f.apt.trim() || undefined, zoneId: f.zoneId } } : {}),
    storeId: delivery ? (zone?.branchId ?? f.storeId) : f.storeId,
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
