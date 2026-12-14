import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomBytes } from 'node:crypto';
import type { CartLine, Fulfilment, OrderStatus, Product } from '@/types';
import { PRODUCTS as DEFAULT_PRODUCTS } from '@/data/menu';
import { DEFAULT_SETTINGS, SETTINGS_KEYS, type Settings, type SettingsKey } from '@/lib/settings';
import type { PricedOrder } from './pricing';

export interface OrderRow {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: OrderStatus;
  fulfilment: Fulfilment;
  customer: { name: string; email: string; phone: string };
  address: PricedOrder['address'];
  storeId: string;
  instructions: string | null;
  payment: string;
  promo: string | null;
  lines: CartLine[];
  totals: PricedOrder['totals'];
  etaMinutes: number;
  events: { status: OrderStatus; at: string }[];
}

/**
 * Schema/data migrations, tracked with SQLite's user_version. Each step runs once, in order.
 */
function runMigrations(db: Database.Database) {
  const version = db.pragma('user_version', { simple: true }) as number;
  const steps: Array<() => void> = [
    // 1 — Morocco: built-in menu repriced from USD cents to dirham centimes. Only rows still at
    //     their original seed price are changed, so prices edited in the dashboard are kept.
    () => {
      const usdToMad: Record<string, [number, number]> = {
        p1: [1299, 5500], p2: [1799, 7500], p3: [1599, 7000], p4: [1499, 7000], p5: [1399, 6000],
        p6: [1449, 6500], p7: [1699, 8000], p8: [1499, 7000], s1: [599, 2000], s2: [699, 2500],
        s3: [399, 1000], x1: [3999, 19900], x2: [2999, 12900], x3: [899, 4500],
      };
      const get = db.prepare('SELECT data_json FROM products WHERE id = ?');
      const set = db.prepare('UPDATE products SET data_json = ?, updated_at = ? WHERE id = ?');
      const now = new Date().toISOString();
      for (const [id, [oldPrice, newPrice]] of Object.entries(usdToMad)) {
        const row = get.get(id) as { data_json: string } | undefined;
        if (!row) continue;
        const p = JSON.parse(row.data_json) as Product;
        if (p.price === oldPrice) set.run(JSON.stringify({ ...p, price: newPrice }), now, id);
      }
    },
  ];
  for (let v = version; v < steps.length; v++) {
    db.transaction(() => {
      steps[v]!();
      db.pragma(`user_version = ${v + 1}`);
    })();
  }
}

export function openDb(path: string, seedProducts: Product[] = DEFAULT_PRODUCTS) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id           TEXT PRIMARY KEY,
      created_at   TEXT NOT NULL,
      updated_at   TEXT NOT NULL,
      status       TEXT NOT NULL,
      fulfilment   TEXT NOT NULL,
      name         TEXT NOT NULL,
      email        TEXT NOT NULL,
      phone        TEXT NOT NULL,
      address_json TEXT,
      store_id     TEXT NOT NULL,
      instructions TEXT,
      payment      TEXT NOT NULL,
      promo        TEXT,
      lines_json   TEXT NOT NULL,
      subtotal     INTEGER NOT NULL,
      discount     INTEGER NOT NULL,
      delivery_fee INTEGER NOT NULL,
      tax          INTEGER NOT NULL,
      total        INTEGER NOT NULL,
      item_count   INTEGER NOT NULL,
      eta_minutes  INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE TABLE IF NOT EXISTS order_events (
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      status   TEXT NOT NULL,
      at       TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_events_order ON order_events(order_id);
    CREATE TABLE IF NOT EXISTS product_settings (
      product_id TEXT PRIMARY KEY,
      available  INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS products (
      id         TEXT PRIMARY KEY,
      slug       TEXT NOT NULL UNIQUE,
      data_json  TEXT NOT NULL,
      sort       INTEGER NOT NULL,
      deleted    INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (
      key        TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // First run: the menu table starts as a copy of the built-in menu, then the dashboard owns it.
  if ((db.prepare('SELECT count(*) AS c FROM products').get() as { c: number }).c === 0) {
    const now = new Date().toISOString();
    const ins = db.prepare('INSERT INTO products (id, slug, data_json, sort, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)');
    db.transaction(() => seedProducts.forEach((p, i) => ins.run(p.id, p.slug, JSON.stringify(p), i * 10, now, now)))();
  }

  runMigrations(db);

  type Raw = Record<string, unknown>;
  const toOrder = (r: Raw, events: { status: OrderStatus; at: string }[] = []): OrderRow => ({
    id: r.id as string,
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
    status: r.status as OrderStatus,
    fulfilment: r.fulfilment as Fulfilment,
    customer: { name: r.name as string, email: r.email as string, phone: r.phone as string },
    address: r.address_json ? JSON.parse(r.address_json as string) : null,
    storeId: r.store_id as string,
    instructions: (r.instructions as string | null) ?? null,
    payment: r.payment as string,
    promo: (r.promo as string | null) ?? null,
    lines: JSON.parse(r.lines_json as string),
    totals: {
      subtotal: r.subtotal as number,
      discount: r.discount as number,
      deliveryFee: r.delivery_fee as number,
      tax: r.tax as number,
      total: r.total as number,
      count: r.item_count as number,
    },
    etaMinutes: r.eta_minutes as number,
    events,
  });

  const insertOrder = db.prepare(`
    INSERT INTO orders (id, created_at, updated_at, status, fulfilment, name, email, phone, address_json, store_id,
      instructions, payment, promo, lines_json, subtotal, discount, delivery_fee, tax, total, item_count, eta_minutes)
    VALUES (@id, @now, @now, 'received', @fulfilment, @name, @email, @phone, @address, @storeId,
      @instructions, @payment, @promo, @lines, @subtotal, @discount, @deliveryFee, @tax, @total, @count, @eta)`);
  const insertEvent = db.prepare('INSERT INTO order_events (order_id, status, at) VALUES (?, ?, ?)');
  const selectOne = db.prepare('SELECT * FROM orders WHERE id = ?');
  const selectEvents = db.prepare('SELECT status, at FROM order_events WHERE order_id = ? ORDER BY at, rowid');
  const exists = db.prepare('SELECT 1 FROM orders WHERE id = ?');

  const newId = () => {
    for (;;) {
      // 30 bits of randomness, rendered as 6 base-32 chars: hard to guess, easy to read out loud.
      const id = 'PH-' + randomBytes(4).readUInt32BE(0).toString(32).toUpperCase().padStart(6, '0').slice(-6);
      if (!exists.get(id)) return id;
    }
  };

  return {
    db,

    createOrder: db.transaction((o: PricedOrder, now = new Date().toISOString()): OrderRow => {
      const id = newId();
      insertOrder.run({
        id,
        now,
        fulfilment: o.fulfilment,
        name: o.customer.name,
        email: o.customer.email,
        phone: o.customer.phone,
        address: o.address ? JSON.stringify(o.address) : null,
        storeId: o.storeId,
        instructions: o.instructions,
        payment: o.payment,
        promo: o.promo,
        lines: JSON.stringify(o.lines),
        ...o.totals,
        eta: o.etaMinutes,
      });
      insertEvent.run(id, 'received', now);
      return toOrder(selectOne.get(id) as Raw, [{ status: 'received', at: now }]);
    }),

    getOrder(id: string): OrderRow | null {
      const r = selectOne.get(id) as Raw | undefined;
      return r ? toOrder(r, selectEvents.all(id) as OrderRow['events']) : null;
    },

    listOrders(f: { status?: string; q?: string; from?: string; to?: string; limit?: number } = {}): OrderRow[] {
      const where: string[] = [];
      const params: Record<string, unknown> = {};
      if (f.status === 'active') where.push(`status NOT IN ('completed','cancelled')`);
      else if (f.status) {
        where.push('status = @status');
        params.status = f.status;
      }
      if (f.q) {
        where.push('(id LIKE @q OR name LIKE @q OR email LIKE @q OR phone LIKE @q)');
        params.q = `%${f.q}%`;
      }
      if (f.from) {
        where.push('created_at >= @from');
        params.from = f.from;
      }
      if (f.to) {
        where.push('created_at < @to');
        params.to = f.to;
      }
      params.limit = Math.min(f.limit ?? 200, 500);
      const sql = `SELECT * FROM orders ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC LIMIT @limit`;
      return (db.prepare(sql).all(params) as Raw[]).map((r) => toOrder(r));
    },

    updateStatus: db.transaction((id: string, status: OrderStatus, now = new Date().toISOString()) => {
      db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(status, now, id);
      insertEvent.run(id, status, now);
    }),

    allOrdersSince(iso: string): OrderRow[] {
      return (db.prepare('SELECT * FROM orders WHERE created_at >= ? ORDER BY created_at').all(iso) as Raw[]).map((r) => toOrder(r));
    },

    customers() {
      return db
        .prepare(
          `SELECT lower(email) AS email, max(name) AS name, max(phone) AS phone, count(*) AS orders,
                  sum(CASE WHEN status != 'cancelled' THEN total ELSE 0 END) AS spent,
                  max(created_at) AS lastOrder, min(created_at) AS firstOrder
           FROM orders GROUP BY lower(email) ORDER BY lastOrder DESC LIMIT 500`,
        )
        .all() as { email: string; name: string; phone: string; orders: number; spent: number; lastOrder: string; firstOrder: string }[];
    },

    unavailableProducts(): Set<string> {
      const rows = db.prepare('SELECT product_id FROM product_settings WHERE available = 0').all() as { product_id: string }[];
      return new Set(rows.map((r) => r.product_id));
    },

    // ---------------------------------------------------------------- Menu
    /** Menu items in display order. Soft-deleted items are kept so old orders still make sense. */
    listProducts(includeDeleted = false): Product[] {
      const where = includeDeleted ? '' : 'WHERE deleted = 0';
      const rows = db.prepare(`SELECT data_json FROM products ${where} ORDER BY sort, created_at`).all() as { data_json: string }[];
      return rows.map((r) => JSON.parse(r.data_json) as Product);
    },

    getProduct(id: string): Product | null {
      const r = db.prepare('SELECT data_json FROM products WHERE id = ? AND deleted = 0').get(id) as { data_json: string } | undefined;
      return r ? (JSON.parse(r.data_json) as Product) : null;
    },

    slugTaken(slug: string, exceptId?: string) {
      return !!db.prepare('SELECT 1 FROM products WHERE slug = ? AND id != ?').get(slug, exceptId ?? '');
    },

    createProduct(p: Product, now = new Date().toISOString()) {
      const max = (
        db.prepare(`SELECT coalesce(max(sort), 0) AS m FROM products WHERE json_extract(data_json, '$.category') = ?`).get(p.category) as {
          m: number;
        }
      ).m;
      db.prepare('INSERT INTO products (id, slug, data_json, sort, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(
        p.id,
        p.slug,
        JSON.stringify(p),
        max + 10,
        now,
        now,
      );
      return p;
    },

    updateProduct(p: Product, now = new Date().toISOString()) {
      db.prepare('UPDATE products SET slug = ?, data_json = ?, updated_at = ? WHERE id = ?').run(p.slug, JSON.stringify(p), now, p.id);
      return p;
    },

    deleteProduct(id: string, now = new Date().toISOString()) {
      // Free the slug so a new item can reuse the name later.
      db.prepare("UPDATE products SET deleted = 1, slug = slug || '~' || ?, updated_at = ? WHERE id = ?").run(Date.now(), now, id);
    },

    // ------------------------------------------------------------ Settings
    /** Saved settings merged over the defaults, section by section. */
    getSettings(): Settings {
      const rows = db.prepare('SELECT key, value_json FROM settings').all() as { key: string; value_json: string }[];
      const out = structuredClone(DEFAULT_SETTINGS) as unknown as Record<string, unknown>;
      for (const r of rows) if ((SETTINGS_KEYS as string[]).includes(r.key)) out[r.key] = JSON.parse(r.value_json);
      return out as unknown as Settings;
    },

    /** Sections the owner has saved at least once, with when. Unsaved ones still use defaults. */
    savedSettings(): Partial<Record<SettingsKey, string>> {
      const rows = db.prepare('SELECT key, updated_at FROM settings').all() as { key: SettingsKey; updated_at: string }[];
      return Object.fromEntries(rows.map((r) => [r.key, r.updated_at]));
    },

    saveSetting<K extends SettingsKey>(key: K, value: Settings[K], now = new Date().toISOString()) {
      db.prepare(
        `INSERT INTO settings (key, value_json, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
      ).run(key, JSON.stringify(value), now);
    },

    setAvailability(productId: string, available: boolean) {
      db.prepare(
        `INSERT INTO product_settings (product_id, available) VALUES (?, ?)
         ON CONFLICT(product_id) DO UPDATE SET available = excluded.available`,
      ).run(productId, available ? 1 : 0);
    },
  };
}

export type Store = ReturnType<typeof openDb>;
