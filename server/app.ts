import express, { type Request, type Response } from 'express';
import type { OrderStatus } from '@/types';
import { ALL_STATUSES, canTransition } from '@/lib/orderStatus';
import type { Store } from './db';
import { createAuth, rateLimit } from './auth';
import { priceOrder } from './pricing';
import { computeStats } from './stats';
import { buildProduct, MAX_UPLOAD_BYTES, saveUpload, slugify } from './products';

type Auth = ReturnType<typeof createAuth>;

/** Public view of an order — no personal data, safe to expose by id. */
const publicStatus = (o: NonNullable<ReturnType<Store['getOrder']>>) => ({
  id: o.id,
  status: o.status,
  fulfilment: o.fulfilment,
  etaMinutes: o.etaMinutes,
  createdAt: o.createdAt,
  events: o.events,
});

export function createApp(store: Store, auth: Auth, opts: { uploadDir?: string } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');
  app.use('/api', express.json({ limit: '50kb' }));

  // Basic security headers for API responses.
  app.use('/api', (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  const api = express.Router();

  // ------------------------------------------------------------------ Public
  api.get('/health', (_req, res) => res.json({ ok: true }));

  api.get('/menu/availability', (_req, res) => res.json({ unavailable: [...store.unavailableProducts()] }));

  /** The live menu (items added or edited in the dashboard included). */
  api.get('/menu', (_req, res) => {
    const off = store.unavailableProducts();
    res.json({ products: store.listProducts().map((p) => ({ ...p, available: !off.has(p.id) })) });
  });

  api.post('/orders', rateLimit(20, 60_000), (req, res) => {
    const result = priceOrder(req.body ?? {}, store.unavailableProducts(), store.listProducts());
    if (!result.ok) return res.status(422).json({ message: result.errors[0], errors: result.errors });
    const order = store.createOrder(result.order);
    res.status(201).json({ id: order.id, etaMinutes: order.etaMinutes, total: order.totals.total });
  });

  api.get('/orders/:id/status', (req, res) => {
    const order = store.getOrder(String(req.params.id).toUpperCase());
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    res.json(publicStatus(order));
  });

  // ------------------------------------------------------------------- Admin
  api.post('/admin/login', rateLimit(5, 60_000), (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!auth.checkCredentials(email, password)) return res.status(401).json({ message: 'Incorrect email or password.' });
    auth.setCookie(res, auth.issue(email.trim().toLowerCase()));
    res.json({ email: email.trim().toLowerCase() });
  });

  api.post('/admin/logout', (_req, res) => {
    auth.clearCookie(res);
    res.json({ ok: true });
  });

  const admin = express.Router();
  admin.use(auth.requireAdmin);

  admin.get('/me', (_req, res) => res.json({ email: res.locals.admin }));

  admin.get('/stats', (_req, res) => {
    const since = new Date();
    since.setDate(since.getDate() - 14);
    since.setHours(0, 0, 0, 0);
    res.json(computeStats(store.allOrdersSince(since.toISOString())));
  });

  admin.get('/orders', (req: Request, res: Response) => {
    const q = (k: string) => (typeof req.query[k] === 'string' ? (req.query[k] as string).trim() : undefined);
    const status = q('status');
    if (status && status !== 'active' && !ALL_STATUSES.includes(status as OrderStatus))
      return res.status(400).json({ message: 'Unknown status.' });
    res.json({ orders: store.listOrders({ status, q: q('q')?.slice(0, 80), from: q('from'), to: q('to') }) });
  });

  admin.get('/orders/:id', (req, res) => {
    const order = store.getOrder(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    res.json(order);
  });

  admin.patch('/orders/:id', (req, res) => {
    const order = store.getOrder(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    const to = req.body?.status as OrderStatus;
    if (!ALL_STATUSES.includes(to)) return res.status(400).json({ message: 'Unknown status.' });
    if (!canTransition(order.status, to, order.fulfilment))
      return res.status(409).json({ message: `Can't move an order from "${order.status}" to "${to}".` });
    store.updateStatus(order.id, to);
    res.json(store.getOrder(order.id));
  });

  admin.get('/customers', (_req, res) => res.json({ customers: store.customers() }));

  admin.get('/products', (_req, res) => {
    const off = store.unavailableProducts();
    res.json({ products: store.listProducts().map((p) => ({ ...p, available: !off.has(p.id) })) });
  });

  admin.get('/products/:id', (req, res) => {
    const product = store.getProduct(req.params.id);
    if (!product) return res.status(404).json({ message: 'Menu item not found.' });
    res.json({ ...product, available: !store.unavailableProducts().has(product.id) });
  });

  admin.post('/products', (req, res) => {
    const result = buildProduct(req.body ?? {});
    if (!result.ok) return res.status(422).json({ message: Object.values(result.errors)[0], errors: result.errors });
    // Unique, readable URL: margherita, margherita-2, …
    let slug = result.product.slug;
    for (let n = 2; store.slugTaken(slug); n++) slug = `${slugify(result.product.name)}-${n}`;
    const product = store.createProduct({ ...result.product, slug });
    res.status(201).json({ ...product, available: true });
  });

  admin.put('/products/:id', (req, res) => {
    const existing = store.getProduct(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Menu item not found.' });
    const result = buildProduct(req.body ?? {}, existing);
    if (!result.ok) return res.status(422).json({ message: Object.values(result.errors)[0], errors: result.errors });
    store.updateProduct(result.product);
    res.json({ ...result.product, available: !store.unavailableProducts().has(existing.id) });
  });

  admin.delete('/products/:id', (req, res) => {
    if (!store.getProduct(req.params.id)) return res.status(404).json({ message: 'Menu item not found.' });
    store.deleteProduct(req.params.id);
    res.json({ ok: true });
  });

  admin.patch('/products/:id', (req, res) => {
    const product = store.getProduct(req.params.id);
    if (!product) return res.status(404).json({ message: 'Menu item not found.' });
    if (typeof req.body?.available !== 'boolean') return res.status(400).json({ message: '"available" must be true or false.' });
    store.setAvailability(product.id, req.body.available);
    res.json({ id: product.id, available: req.body.available });
  });

  admin.post(
    '/uploads',
    express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: MAX_UPLOAD_BYTES }),
    async (req, res) => {
      if (!opts.uploadDir) return res.status(503).json({ message: 'Uploads are not configured.' });
      if (!Buffer.isBuffer(req.body)) return res.status(415).json({ message: 'Use a JPG, PNG or WebP image.' });
      try {
        res.status(201).json({ url: await saveUpload(req.body, req.headers['content-type'], opts.uploadDir) });
      } catch (e) {
        res.status(422).json({ message: (e as Error).message });
      }
    },
  );

  api.use('/admin', admin);
  api.use((_req, res) => res.status(404).json({ message: 'Not found.' }));
  app.use('/api', api);

  return app;
}
