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

const ADMIN = { email: 'admin@test.local', password: 'correct-horse-battery' };

const order = (over: Record<string, unknown> = {}) => ({
  customer: { name: 'Ada Lovelace', email: 'ada@example.com', phone: '2125550100' },
  fulfilment: 'pickup',
  storeId: 'manhattan',
  payment: 'pay-at-pickup',
  promo: null,
  items: [{ productId: 'p2', quantity: 2, config: { size: 'large', crust: 'stuffed', toppings: ['cheese'] }, unitPrice: 1 }],
  ...over,
});

describe('priceOrder', () => {
  it('ignores client prices and re-prices from the menu', () => {
    const r = priceOrder(order());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // Pepperoni 17.99 + large 4.00 + stuffed 2.50 + cheese 1.50 = 25.99
    expect(r.order.lines[0]!.unitPrice).toBe(2599);
    expect(r.order.totals.subtotal).toBe(5198);
  });

  it('rejects unknown options, products and sold-out items', () => {
    expect(priceOrder(order({ items: [{ productId: 'p2', quantity: 1, config: { size: 'giant' } }] })).ok).toBe(false);
    expect(priceOrder(order({ items: [{ productId: 'nope', quantity: 1 }] })).ok).toBe(false);
    expect(priceOrder(order(), new Set(['p2'])).ok).toBe(false);
  });

  it('routes deliveries to the store for the ZIP and refuses unknown areas', () => {
    const ok = priceOrder(order({ fulfilment: 'delivery', payment: 'pay-on-delivery', address: { street: '1 Main St', zip: '11201' } }));
    expect(ok.ok && ok.order.storeId).toBe('brooklyn');
    expect(priceOrder(order({ fulfilment: 'delivery', payment: 'pay-on-delivery', address: { street: '1 Main St', zip: '90210' } })).ok).toBe(false);
  });
});

describe('API', () => {
  let server: Server;
  let base = '';
  let cookie = '';

  beforeAll(async () => {
    const store = openDb(':memory:');
    const auth = createAuth({ ...ADMIN, secret: 'x'.repeat(40), secure: false });
    server = createApp(store, auth, { uploadDir: join(mkdtempSync(join(tmpdir(), 'pp-')), 'uploads') }).listen(0);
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
      price: 1650,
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

    // Public menu shows it, and orders are priced from the database (large = +$4.00).
    const menu = (await (await fetch(`${base}/menu`)).json()) as { products: { id: string }[] };
    expect(menu.products.some((x) => x.id === p.id)).toBe(true);
    const ordered = await json('/orders', {
      method: 'POST',
      body: JSON.stringify(order({ items: [{ productId: p.id, quantity: 1, config: { size: 'large', crust: 'thin', toppings: [] } }] })),
    });
    expect(((await ordered.json()) as { total: number }).total).toBe(Math.round(2050 * 1.07));

    const edited = await json(`/admin/products/${p.id}`, { method: 'PUT', body: JSON.stringify({ ...item, price: 1700 }) });
    expect(((await edited.json()) as { price: number }).price).toBe(1700);

    expect((await json(`/admin/products/${p.id}`, { method: 'DELETE' })).status).toBe(200);
    const after = (await (await fetch(`${base}/menu`)).json()) as { products: { id: string }[] };
    expect(after.products.some((x) => x.id === p.id)).toBe(false);
    // Removed items can't be ordered any more.
    const gone = await json('/orders', { method: 'POST', body: JSON.stringify(order({ items: [{ productId: p.id, quantity: 1 }] })) });
    expect(gone.status).toBe(422);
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
