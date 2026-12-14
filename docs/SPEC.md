# PizzaHub — Product specification (v2: real restaurant, Morocco)

_Last updated: 2026-11-29_

## 1. Context

PizzaHub is a **real pizzeria in Morocco**. The existing app (storefront + Express/SQLite API + kitchen dashboard) was built as a New-York concept. This version turns it into the restaurant's production website.

**Decisions taken with the owner**

| Topic | Decision |
| --- | --- |
| Market | Morocco — prices in **dirhams (DH)**, phone `06 25 21 84 43`, email `support@streamb4.com` |
| Language | English (unchanged) |
| Prices | **TTC** — VAT is included in menu prices; no separate tax line |
| Payment | **Cash on delivery / at pickup** for now. Code is structured so an online provider (CMI) can be added later; nothing pretends to take card payments |
| Delivery fees | **Per neighbourhood (quartier)**, each with its own fee and minimum order, managed in the dashboard |
| Emails | **Gmail SMTP** with an app password (limit ≈ 500/day) |
| Accounts | Customers can create an account, see their orders and reorder; guest checkout stays available |
| Hosting | Local for now (`npm run dev`, port 3028) |

**Out of scope for this version:** online card payment, SMS/WhatsApp, multi-language, delivery-driver app.

## 2. Users & roles

| Role | Can |
| --- | --- |
| Guest | Browse, order as guest, track an order |
| Customer (account) | Everything a guest can + saved details, order history, reorder, leave a review for an order they received |
| Admin (kitchen) | Dashboard: orders, menu, customers, **settings**, review moderation |

## 3. Sitemap

```
/                     Home
/menu                 Menu (categories, filters, search)
/menu/:slug           Product (size, crust, toppings, notes)
/cart                 Cart
/checkout             Checkout (delivery: quartier + address · pickup: branch)
/order/:id            Order confirmation + live tracking
/account              My account: profile, saved address, order history, reorder   [NEW]
/account/login        Sign in / create account / forgot password                   [NEW]
/account/reset        Set a new password (link from email)                          [NEW]
/about  /gallery  /locations  /reviews  /contact
/sitemap.xml /robots.txt                                                          [NEW]

/admin                Overview
/admin/orders(/:id)   Orders
/admin/customers      Customers
/admin/products(/new|/:id)  Menu
/admin/reviews        Review moderation                                         [NEW]
/admin/settings       Restaurant settings                                       [NEW]
```

## 4. Features

### 4.1 Localisation (Phase 1)
- All money in DH (stored in centimes, displayed `75 DH` / `75,50 DH`).
- Built-in menu repriced for Morocco; existing database rows are migrated only where the price is still the original seed value (owner edits are preserved).
- Tax line removed everywhere (storefront, checkout, emails, dashboard). Old orders keep their recorded totals.

### 4.2 Restaurant settings in the dashboard (Phase 2)
Stored in the database, editable at `/admin/settings`, read by the storefront via `GET /api/settings`:
- **Contact:** phone, email, WhatsApp link (optional), social links.
- **Branches:** name, address, phone, map coordinates, pickup on/off.
- **Opening hours:** per day, with “closed” days. Outside hours the site shows “Closed — opens at …” and the API refuses orders.
- **Delivery zones:** quartier name, branch, fee, minimum order, active. Free delivery above an optional threshold.
- **Promo codes:** code, % off, minimum order, active, optional expiry.
- Every value is validated on the server; the storefront never trusts client-side totals.

### 4.3 Email notifications (Phase 3)
Gmail SMTP (`SMTP_USER`, `SMTP_PASS` app password in `server/.env`, never in the browser).
- To the **customer**: order received (with summary), out for delivery / ready for pickup, cancelled.
- To the **restaurant**: new order alert.
- Account emails: welcome, password reset.
- Sending is asynchronous and never blocks or fails an order; failures are logged and visible on the order in the dashboard.

### 4.4 Customer accounts (Phase 4)
- Email + password (scrypt hash), session in an httpOnly SameSite cookie (separate from the admin cookie), login rate-limited.
- Profile: name, phone, default quartier + address (pre-fills checkout).
- Order history with status, reorder (re-priced from today's menu), and links to tracking.
- Forgot password: single-use, 1-hour token sent by email.

### 4.5 Real reviews & content (Phase 5)
- The sample reviews, ratings and “concept project” notes are removed — a real business must not show invented reviews.
- Customers with a **completed** order can review it (1–5 stars + text). Reviews appear after the admin approves them; the average is computed from approved reviews only.
- Sample people and stories on About/Home are replaced with neutral copy until the owner provides real content (see §8).
- SEO: `sitemap.xml` (static pages + menu items), `robots.txt` (blocks `/admin`, `/account`, `/api`), canonical URLs, LocalBusiness/Restaurant JSON-LD built from settings.

## 5. Data model (SQLite)

Existing: `orders`, `order_events`, `products`, `product_settings`.

New tables:

```
settings        (key TEXT PK, value_json TEXT, updated_at)
                keys: contact, branches, hours, delivery, promos

customers       (id TEXT PK, email TEXT UNIQUE, name, phone, password_hash, password_salt,
                 address_json, created_at, updated_at)
customer_tokens (token_hash TEXT PK, customer_id FK, purpose 'reset', expires_at, used_at)

reviews         (id TEXT PK, order_id FK UNIQUE, customer_id FK, rating INT 1–5, text,
                 status 'pending'|'approved'|'rejected', created_at, moderated_at)

email_log       (id INTEGER PK, order_id NULL, to_addr, template, status 'sent'|'failed',
                 error, created_at)
```

Changes to `orders`: `customer_id` (nullable), `zone_id` (delivery quartier). Tax column kept for history (0 for new orders).

## 6. API additions

```
GET  /api/settings                         public settings (contact, branches, hours, zones, open-now)
GET  /api/admin/settings  PUT /api/admin/settings/:key

POST /api/account/register | login | logout | forgot | reset
GET  /api/account/me       PUT /api/account/me
GET  /api/account/orders

POST /api/reviews                          (customer, completed order only)
GET  /api/reviews                          approved only
GET  /api/admin/reviews    PATCH /api/admin/reviews/:id

GET  /sitemap.xml  /robots.txt
```

## 7. Design system

The existing PizzaHub system is kept (charcoal `#151515`, cream `#F7F2E9`, tomato `#C83D2D`, olive `#68704D`, Fraunces + Inter, 4px spacing scale, tokens in `src/styles/base.css`). New screens (account, settings, reviews moderation) reuse the same components: `field`, `input`, `option`, `chip`, `a-card`, `a-table`, `pill`, `notice`, `skeleton`, `empty`.

> UI UX Pro Max is a Claude Code plugin the owner installs (`/plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill`, then `/plugin install ui-ux-pro-max@ui-ux-pro-max-skill`). It was **not** available in this session; design decisions follow the existing system.

## 8. Content the owner must provide

- Real branch addresses, map positions and phone per branch (enter in Settings).
- Opening hours, delivery quartiers and fees (Settings).
- Final menu prices (Menu — the DH prices are sensible defaults, not the restaurant's).
- About-page story, team photos/names, founding year.
- Gmail address + app password for emails (`server/.env`).

## 9. Roadmap

| Phase | Deliverable | Done when |
| --- | --- | --- |
| 1 | Morocco localisation | DH everywhere, no tax line, tests updated |
| 2 | Settings | Hours/zones/promos/branches editable and enforced by the API |
| 3 | Emails | Order + status emails sent through Gmail, logged, non-blocking |
| 4 | Accounts | Register/login/reset, history, reorder, checkout prefill |
| 5 | Reviews, SEO, content | No sample content left; moderated real reviews; sitemap/robots |
| 6 | QA | typecheck, lint, unit + API tests, build, browser pass on desktop/tablet/mobile |
