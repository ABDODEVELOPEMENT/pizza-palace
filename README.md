# PizzaHub — Premium pizzeria & online ordering

An editorial, conversion-focused pizzeria website built with **React 18 + TypeScript + Vite**:
charcoal and cream, one tomato-red action colour, Fraunces + Inter type, and a complete ordering flow
(pizza builder → cart → checkout → confirmation).

> **Concept project.** PizzaHub is a fictional restaurant. Reviews and locations are sample content, and the site says so in the UI.

![Home](screenshots/desktop-home.webp)

## Pages

| Route | What it does |
| --- | --- |
| `/` | Campaign-style hero, featured pizzas, craft story, ranked best sellers, ingredients, guest notes, visit info |
| `/menu` | Category and dietary filters generated from the menu data, search, deep-linkable (`?category=sides&tag=veggie`) |
| `/menu/:slug` | Size, crust, extra toppings, special instructions, quantity, live price, sticky buy bar on mobile |
| `/cart` | Editable lines, delivery/pickup, promo codes (`WELCOME10`; `PIZZA20` needs $40+), free-delivery meter, totals |
| `/checkout` | Validated contact, address (delivery ZIP check) or pickup store, payment on delivery/pickup, order notes, error summary |
| `/order/:id` | Order confirmation with a **live tracker** that follows the kitchen's status updates |
| `/about`, `/locations`, `/reviews`, `/contact` | Story, store map + ZIP checker, reviews (sample, average computed from data), contact & FAQ |
| `/admin` | **Kitchen dashboard** (sign-in required) — see below |

## Kitchen dashboard (`/admin`)

![Dashboard](screenshots/admin-overview.jpg)

| Page | What it does |
| --- | --- |
| Overview | Today's revenue, orders, average ticket and orders in progress (vs yesterday), live queue with one-click "next step", 14-day revenue chart, best sellers, delivery vs pickup |
| Orders | Tabs (in progress / all / received / completed / cancelled), date range, search by id, name, email or phone, CSV export |
| Order detail | Progress steps, next-step button, cancel with confirmation, items with options and kitchen notes, totals, customer contact, history, printable ticket |
| Customers | Everyone who has ordered: order count, total spent, last order, search |
| Menu | **Add, edit and remove items** (name, category, price, description, ingredients, labels, badge, pizza options) with photo upload — drag & drop, auto-cropped to 4:5 and converted to WebP. Mark items sold out: the website shows "Sold out" and the API refuses them |
| Settings | **Contact** (phone, email, WhatsApp, social links), **opening hours** per day (after-midnight closing supported, Morocco time), **delivery zones** by neighbourhood (fee, minimum order, branch, on/off, free-delivery threshold, ETA, delivery on/off), **branches** (address, map position, photo, pickup on/off) and **promo codes** (% off, minimum order, last day, on/off). Sections never saved are flagged on the Overview until the owner confirms them |

Orders move forward one step at a time: Received → Preparing → In the oven → Out for delivery / Ready for pickup → Completed. They can be cancelled at any step before completion. The dashboard refreshes every 15 seconds and the tab title shows how many orders are waiting.

**Sign-in.** Credentials live in `server/.env` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SESSION_SECRET`). A local file with a random password was generated for you; to change it, edit the file and restart. `server/.env.example` documents the format. Sessions are a signed, expiring (12 h), httpOnly, SameSite=Strict cookie; the login route is rate-limited.

## Backend

`server/` is a small Express + SQLite API that serves the storefront on the same port (Vite runs as middleware in development).

- `POST /api/orders` — **re-prices every order on the server** from product and option ids; client prices and totals are ignored. Uses the saved settings: refuses orders outside opening hours, prices delivery by neighbourhood (fee + minimum order), routes it to that zone's branch, and only honours active promo codes. Checks sold-out items.
- `GET /api/settings` — public contact, branches, hours, open/closed status and active delivery zones (never the promo list). `POST /api/promo` checks one code at a time.
- `GET /api/admin/settings`, `PUT /api/admin/settings/:section` — validated on the server; a zone must point at an existing branch.
- `GET /api/orders/:id/status` — public, no personal data; used by the confirmation page.
- `/api/admin/*` — login, stats, orders, status changes, customers, menu availability (all require the session cookie).
- The menu lives in the database. On first start it is filled from `src/data/menu.ts`; after that the dashboard owns it, so later edits to that file do not change a running menu.
- `GET /api/menu` serves the live menu to the storefront (which falls back to the built-in menu in demo mode).
- Uploaded photos are stored in `server/data/uploads/` and served at `/uploads/`. Uploads are admin-only, limited to JPG/PNG/WebP up to 8 MB, and re-encoded on the server.
- Data is stored in `server/data/pizza-palace.db`. Delete that file to start from an empty database with the built-in menu.

## Ordering & honesty rules

- No card data is collected. Payment is cash or card **on delivery / at pickup**.
- With `VITE_ORDER_API_URL=/api/orders` (set in `.env`), orders are saved to the database. Only a 2xx response with an order id counts as success; any failure shows an error and says nothing was placed.
- Without that variable the site runs in **demo mode**: checkout and confirmation both say no order was sent and nothing was charged.
- No emails or SMS are sent yet; the confirmation page doesn't promise a receipt.
- The contact form opens the visitor's email app (there is no message backend), and newsletter sign-up says it isn't connected.

## Design system

Tokens live in `src/styles/base.css`: colours (`--ink`, `--cream`, `--tomato`, `--olive`, `--stone`), a fluid type scale, a 4px spacing scale, radius, shadows and motion curves. Components (`btn`, `chip`, `option`, `stepper`, `p-card`, `drawer`, `notice`, `skeleton`…) are in `components.css`, page layouts in `pages.css`.

Motion: hero clip/zoom reveal, rotating badge, marquee, image curtain reveals, staggered entrances, cart badge bump, drawer slide. Everything is disabled under `prefers-reduced-motion`.

## Engineering

- Business logic is framework-free and unit-tested: `lib/cart.ts` (pricing, reducer, promos, totals) and `lib/checkout.ts` (validation, delivery-area routing, order payload).
- Cart: `useReducer` + Context, persisted to `localStorage`, cart drawer + sticky mobile order bar.
- SEO: per-route title/description, Open Graph tags, `Restaurant` JSON-LD in `index.html`.
- Accessibility: landmarks, skip link, labelled forms with linked error messages and a focusable error summary, ARIA radio groups, dialogs with Escape and scroll lock, visible focus.
- Performance: route-level code splitting, route skeletons, WebP images, lazy loading, a preloaded hero image.

## Scripts

```bash
npm install
npm run dev        # site + API + dashboard on http://localhost:3028
npm run dev:web    # front-end only (Vite), runs in demo mode without the API
npm run lint       # ESLint (typescript-eslint + react-hooks)
npm test           # Vitest — 24 tests, including API tests on an in-memory database
npm run build      # type-check + production build
npm run build:demo # storefront-only build in demo mode (used by Vercel, see vercel.json)
npm start          # serve the production build + API
```

**Deploying:** the dashboard needs the Node server, so deploy to a host that runs Node with a persistent disk (Render, Railway, Fly.io, a VPS). Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SESSION_SECRET` as environment variables, run `npm run build`, then `npm start`. Serve it over HTTPS: in production the session cookie is `Secure`. A static host like Vercel or Netlify can only serve the storefront in demo mode: `vercel.json` runs `npm run build:demo` (`.env.demo` leaves the API URL empty), orders are labelled as demos, and `/admin` explains that the dashboard needs the server. `package.json` pins Node 22 so `better-sqlite3` installs from a prebuilt binary.

## Photography

The photos come from `../images new/`. The originals are never modified. Optimized WebP copies (800w and 1600w) are in `public/images/new/`, and `SOURCES.json` maps each copy back to its original file.

`src/data/media.ts` registers every photo with its alt text, its size and an art-directed focal point (`object-position`). `<Photo>` renders each one with `srcset`, intrinsic dimensions and lazy loading. The hero is eager-loaded and preloaded.

| Used where | Photo |
| --- | --- |
| Home hero, OG image | `pizza-hero` |
| Pepperoni / Margherita / Supreme / BBQ Chicken / Family Feast / Pepperoni Party | `pizza-pepperoni`, `pizza-chef-basil`, `pizza-slicing`, `pizza-chicken-vegetables`, `pizza-feast`, `pizza-cheese-pull` |
| Services: delivery, takeaway, online, dine in, fresh | `pizza-delivery-express`, `pizza-takeaway`, `pizza-online-order`, `restaurant-interior`, `pizza-chef-cheese` |
| Story & chefs | `pizza-chef-portrait`, `pizza-chef-oven`, `pizza-chef-basil` |
| Ingredients | `fresh-ingredients` |
| Gallery (`/gallery`) | 14 photos without baked-in text |

## Known limitations

- Six menu items (Veggie Delight, Hawaiian, Meat Lovers, Four Cheese, the sides and the lunch deal) have no matching photo in `images new`, so they still use the older mockup crops.
- Some new photos have marketing text baked in ("Fast Delivery", "Takeaway", "Order Online"). They are only used as service illustrations, cropped toward the people, and kept out of the gallery.
