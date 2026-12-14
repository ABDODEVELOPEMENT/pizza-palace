import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { openDb } from './db';
import { createAuth } from './auth';
import { createApp } from './app';
import { priceOrder } from './pricing';
import sharp from 'sharp';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PRODUCTS } from '@/data/menu';
import { DEFAULT_SETTINGS, type Settings } from '@/lib/settings';

const ADMIN = { email: 'admin@test.local', password: 'correct-horse-battery' };
/** Monday 13:00 in Casablanca — inside the default opening hours. */
const OPEN = new Date('2026-11-30T12:00:00Z');
/** Monday 08:00 in Casablanca — before opening. */
const CLOSED = new Date('2026-11-30T07:00:00Z');
const price = (o: Record<string, unknown>, s: Settings = DEFAULT_SETTINGS, now = OPEN, off = new Set<string>()) => priceOrder(o, off, PRODUCTS, s, now);
const delivery = (over: Record<string, unknown> = {}) =>
  order({ fulfilment: 'delivery', payment: 'pay-on-delivery', address: { street: '12 Rue Atlas', zoneId: 'z-brooklyn' }, ...over });

const order = (over: Record<string, unknown> = {}) => ({
  customer: { name: 'Ada Lovelace', email: 'ada@example.com', phone: '0612345678' },
  fulfilment: 'pickup',
  storeId: 'manhattan',
  payment: 'pay-at-pickup',
  promo: null,
  items: [{ productId: 'p2', quantity: 2, config: { size: 'large', crust: 'stuffed', toppings: ['cheese'] }, unitPrice: 1 }],
  ...over,
});

describe('priceOrder', () => {
  it('ignores client prices and re-prices from the menu', () => {
    const r = price(order());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // Pepperoni 75 DH + large 20 + stuffed crust 15 + extra cheese 10 = 120 DH
    expect(r.order.lines[0]!.unitPrice).toBe(7500 + 2000 + 1500 + 1000); // pepperoni + large + stuffed + cheese
    expect(r.order.totals.subtotal).toBe(2 * 12000);
  });

  it('rejects unknown options, products and sold-out items', () => {
    expect(price(order({ items: [{ productId: 'p2', quantity: 1, config: { size: 'giant' } }] })).ok).toBe(false);
    expect(price(order({ items: [{ productId: 'nope', quantity: 1 }] })).ok).toBe(false);
    expect(price(order(), DEFAULT_SETTINGS, OPEN, new Set(['p2'])).ok).toBe(false);
  });

  it('routes deliveries to the branch for the neighbourhood and refuses unknown ones', () => {
    const ok = price(delivery());
    expect(ok.ok && ok.order.storeId).toBe('brooklyn');
    expect(ok.ok && ok.order.address?.zone).toBe('Brooklyn');
    expect(price(delivery({ address: { street: '12 Rue Atlas', zoneId: 'z-nowhere' } })).ok).toBe(false);
  });

  it('charges the zone fee and enforces its minimum order', () => {
    const s: Settings = {
      ...DEFAULT_SETTINGS,
      delivery: { ...DEFAULT_SETTINGS.delivery, freeThreshold: null, zones: [{ id: 'z-far', name: 'Far', fee: 2500, minOrder: 50000, branchId: 'brooklyn', active: true }] },
    };
    const short = price(delivery({ address: { street: '12 Rue Atlas', zoneId: 'z-far' } }), s);
    expect(short.ok).toBe(false);
    if (!short.ok) expect(short.errors[0]).toMatch(/minimum order of 500 DH/);
    const big = price(delivery({ address: { street: '12 Rue Atlas', zoneId: 'z-far' }, items: [{ productId: 'x1', quantity: 3 }] }), s);
    expect(big.ok && big.order.totals.deliveryFee).toBe(2500);
  });

  it('refuses orders outside opening hours and when delivery is switched off', () => {
    const closed = price(order(), DEFAULT_SETTINGS, CLOSED);
    expect(closed.ok).toBe(false);
    if (!closed.ok) expect(closed.errors[0]).toMatch(/closed.*open today at 11:00 AM/i);
    const off = { ...DEFAULT_SETTINGS, delivery: { ...DEFAULT_SETTINGS.delivery, enabled: false } };
    expect(price(delivery(), off).ok).toBe(false);
    expect(price(order(), off).ok).toBe(true); // pickup still works
  });

  it('only honours promo codes that are active in the settings', () => {
    expect(price(order({ promo: 'WELCOME10' })).ok && (price(order({ promo: 'WELCOME10' })) as { order: { totals: { discount: number } } }).order.totals.discount).toBe(2400);
    const off = { ...DEFAULT_SETTINGS, promos: { codes: [{ code: 'WELCOME10', label: '', percent: 10, active: false }] } };
    const r = price(order({ promo: 'WELCOME10' }), off);
    expect(r.ok && r.order.totals.discount).toBe(0);
  });
});

describe('API', () => {
  let server: Server;
  let base = '';
  let cookie = '';

  beforeAll(async () => {
    const store = openDb(':memory:');
    const auth = createAuth({ ...ADMIN, secret: 'x'.repeat(40), secure: false });
    server = createApp(store, auth, { uploadDir: join(mkdtempSync(join(tmpdir(), 'pp-')), 'uploads'), now: () => OPEN }).listen(0);
    await new Promise((r) => server.once('listening', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  });
  afterAll(() => server.close());

  const json = (path: string, init: RequestInit = {}) =>
    fetch(base + path, { ...init, headers: { 'Content-Type': 'application/json', cookie, ...(init.headers ?? {}) } });

  it('protects admin routes', async () => {
    expect((await json('/admin/orders')).status).toBe(401);
    expect((await json('/admin/login', { method: 'POST', body: JSON.stringify({ ...ADMIN, password: 'wrong-password!' }) })).status).toBe(401);
  });

  it('creates an order, lets the admin move it forward, and exposes only public status', async () => {
    const created = await json('/orders', { method: 'POST', body: JSON.stringify(order()) });
    expect(created.status).toBe(201);
    const { id } = (await created.json()) as { id: string };

    const login = await json('/admin/login', { method: 'POST', body: JSON.stringify(ADMIN) });
    expect(login.status).toBe(200);
    cookie = login.headers.get('set-cookie')!.split(';')[0]!;
    expect(login.headers.get('set-cookie')).toMatch(/HttpOnly/i);

    const list = (await (await json('/admin/orders?status=active')).json()) as { orders: { id: string }[] };
    expect(list.orders.map((o) => o.id)).toContain(id);

    // Skipping steps is refused; one step forward works.
    expect((await json(`/admin/orders/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'completed' }) })).status).toBe(409);
    expect((await json(`/admin/orders/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'preparing' }) })).status).toBe(200);

    const pub = (await (await fetch(`${base}/orders/${id}/status`)).json()) as Record<string, unknown>;
    expect(pub.status).toBe('preparing');
    expect(JSON.stringify(pub)).not.toContain('ada@example.com');

    const stats = (await (await json('/admin/stats')).json()) as { today: { orders: number; revenue: number } };
    expect(stats.today.orders).toBe(1);
  });

  it('lets the admin add, sell, edit and remove a menu item', async () => {
    const item = {
      name: 'Spicy Diavola',
      category: 'pizzas',
      price: 9500,
      description: 'Spicy salami, chili oil and mozzarella.',
      ingredients: ['Spicy salami', 'Chili oil'],
      tags: ['meat', 'new'],
      customizable: true,
      image: '/uploads/test.webp',
    };
    // Validation
    const bad = await json('/admin/products', { method: 'POST', body: JSON.stringify({ ...item, price: 5 }) });
    expect(bad.status).toBe(422);

    const created = await json('/admin/products', { method: 'POST', body: JSON.stringify(item) });
    expect(created.status).toBe(201);
    const p = (await created.json()) as { id: string; slug: string };
    expect(p.slug).toBe('spicy-diavola');

    // Public menu shows it, and orders are priced from the database (large = +20 DH).
    const menu = (await (await fetch(`${base}/menu`)).json()) as { products: { id: string }[] };
    expect(menu.products.some((x) => x.id === p.id)).toBe(true);
    const ordered = await json('/orders', {
      method: 'POST',
      body: JSON.stringify(order({ items: [{ productId: p.id, quantity: 1, config: { size: 'large', crust: 'thin', toppings: [] } }] })),
    });
    expect(((await ordered.json()) as { total: number }).total).toBe(9500 + 2000); // large = +20 DH, pickup, prices TTC

    const edited = await json(`/admin/products/${p.id}`, { method: 'PUT', body: JSON.stringify({ ...item, price: 9900 }) });
    expect(((await edited.json()) as { price: number }).price).toBe(9900);

    expect((await json(`/admin/products/${p.id}`, { method: 'DELETE' })).status).toBe(200);
    const after = (await (await fetch(`${base}/menu`)).json()) as { products: { id: string }[] };
    expect(after.products.some((x) => x.id === p.id)).toBe(false);
    // Removed items can't be ordered any more.
    const gone = await json('/orders', { method: 'POST', body: JSON.stringify(order({ items: [{ productId: p.id, quantity: 1 }] })) });
    expect(gone.status).toBe(422);
  });

  it('lets the admin change settings, which the storefront and order pricing then use', async () => {
    // Public settings never include the promo list.
    const pub = (await (await fetch(`${base}/settings`)).json()) as Record<string, unknown> & { status: { open: boolean } };
    expect(pub.promos).toBeUndefined();
    expect(pub.status.open).toBe(true);

    expect((await json('/admin/settings/delivery', { method: 'PUT', headers: { cookie: '' }, body: '{}' })).status).toBe(401);
    expect((await json('/admin/settings/nope', { method: 'PUT', body: '{}' })).status).toBe(404);

    const zones = [{ id: 'z-maarif', name: 'Maarif', fee: 2000, minOrder: 0, branchId: 'manhattan', active: true }];
    const bad = await json('/admin/settings/delivery', { method: 'PUT', body: JSON.stringify({ enabled: true, freeThreshold: null, etaMinutes: 2, zones }) });
    expect(bad.status).toBe(422);
    const orphan = await json('/admin/settings/delivery', {
      method: 'PUT',
      body: JSON.stringify({ enabled: true, freeThreshold: null, etaMinutes: 40, zones: [{ ...zones[0], branchId: 'gone' }] }),
    });
    expect(orphan.status).toBe(422);

    const saved = await json('/admin/settings/delivery', { method: 'PUT', body: JSON.stringify({ enabled: true, freeThreshold: null, etaMinutes: 40, zones }) });
    expect(saved.status).toBe(200);
    expect(((await saved.json()) as { saved: Record<string, string> }).saved.delivery).toBeTruthy();

    const placed = await json('/orders', { method: 'POST', body: JSON.stringify(delivery({ address: { street: '12 Rue Atlas', zoneId: 'z-maarif' } })) });
    expect(placed.status).toBe(201);
    expect(((await placed.json()) as { total: number; etaMinutes: number })).toMatchObject({ total: 24000 + 2000, etaMinutes: 40 });

    // Promo codes are checked one at a time.
    expect((await json('/promo', { method: 'POST', body: JSON.stringify({ code: 'welcome10' }) })).status).toBe(200);
    await json('/admin/settings/promos', { method: 'PUT', body: JSON.stringify({ codes: [{ code: 'RAMADAN', percent: 15 }] }) });
    expect((await json('/promo', { method: 'POST', body: JSON.stringify({ code: 'WELCOME10' }) })).status).toBe(404);
    const ramadan = (await (await json('/promo', { method: 'POST', body: JSON.stringify({ code: 'ramadan' }) })).json()) as { percent: number };
    expect(ramadan.percent).toBe(15);

    // Closing every day stops new orders.
    const closedDays = Array.from({ length: 7 }, () => ({ closed: true, open: '11:00', close: '23:00' }));
    await json('/admin/settings/hours', { method: 'PUT', body: JSON.stringify({ days: closedDays }) });
    const refused = await json('/orders', { method: 'POST', body: JSON.stringify(order()) });
    expect(refused.status).toBe(422);
  });

  it('accepts real images on upload and rejects anything else', async () => {
    const png = await sharp({ create: { width: 40, height: 40, channels: 3, background: '#c83d2d' } }).png().toBuffer();
    const ok = await fetch(`${base}/admin/uploads`, { method: 'POST', headers: { 'Content-Type': 'image/png', cookie }, body: png });
    expect(ok.status).toBe(201);
    expect(((await ok.json()) as { url: string }).url).toMatch(/^\/uploads\/.+\.webp$/);

    const fake = await fetch(`${base}/admin/uploads`, { method: 'POST', headers: { 'Content-Type': 'image/png', cookie }, body: 'not an image' });
    expect(fake.status).toBe(422);
    const anon = await fetch(`${base}/admin/uploads`, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: png });
    expect(anon.status).toBe(401);
  });
});
