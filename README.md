# FCOM Kids — Fashion Comfort

A complete e-commerce experience for **FCOM Kids (FCOM – Fashion Comfort, Madurai, Tamil Nadu)**: a playful, premium storefront for children's clothing plus a protected admin dashboard for running the store day to day.

Built with **Next.js 16 (App Router, TypeScript, Tailwind CSS v4)**, **Framer Motion**, **React Hook Form + Zod**, **Recharts**, and a real **Convex** backend.

---

## What's included

### Storefront
- Homepage fully driven by Convex content: animated announcement ticker, hero, categories, new arrivals, best sellers, promo banners, curated collections, why-choose-us, brand story, testimonials, social gallery and newsletter.
- Shop with search, category/price/size filters, sorting, pagination and product cards with wishlist and quick actions.
- Product pages with gallery, variants (size/colour) and live stock, pricing/discounts, fabric care, delivery info, reviews and related products.
- Collections index and individual collection pages (`/collections/[slug]`).
- Cart drawer + full cart page, coupon codes, free-shipping threshold and COD limit rules.
- Checkout with React Hook Form + Zod validation, saved address, coupons, and three payment methods:
  - **Cash on Delivery** (toggle + optional maximum order value).
  - **UPI (manual)** — pay to your UPI ID, submit UTR/reference and optional payment proof screenshot; you approve or reject in the admin.
  - **Razorpay** — server-created orders, checkout.js, server-side HMAC signature verification and a webhook endpoint.
- Order confirmation / tracking page (`/order/[orderNumber]`) protected by an order access token (or phone for lookup), showing payment instructions, pay-now retry for Razorpay, timeline, items, totals and cancellation.
- Guest order tracking page, wishlist, account lookup by email + phone, about, contact, shipping, returns, privacy, terms, `sitemap.xml`, `robots.txt`, custom 404.
- Light/dark theme, store customisation (fonts, colours, layout, radius, ticker, default theme) applied live from the admin.

### Admin dashboard (`/admin`)
- Secure custom admin auth: hashed passwords (scrypt), server-side session tokens (hashed, 7-day TTL), login lockout, roles **owner / admin / staff**, audit logging. Session is validated through `adminSettings.me`; protected layout redirects to `/admin/login`.
- **Dashboard**: KPIs, 14-day revenue/orders chart, order pipeline, recent orders, low-stock alerts, top products, new customers.
- **Products**: full CRUD, category management, variants with stock, image uploads to Convex storage, filters and status.
- **Inventory**: stock adjustments, low-stock thresholds, reason codes and movement history.
- **Offers**: coupon codes (flat/percent, limits, schedules, active) and offer cards.
- **Orders**: filters, status pipeline management (confirm/pack/ship/deliver/cancel), tracking details, notes, refunds, payment/verification history, proof links.
- **Payment verification**: UPI awaiting-verification queue with approve/reject and audit trail (staff restricted).
- **Customers**: searchable directory with lifetime stats and per-customer order history.
- **Homepage content**: homepage section editor (announcement, hero, categories/products selection, about, why choose, testimonials, social gallery, newsletter, footer, section visibility), promotional banners (placement, theme, scheduling), and collections (curated product lists, slugs, badges).
- **Reviews**: moderate pending reviews (approve/reject/pending) and delete.
- **Messages**: contact-form inbox with statuses (new/read/replied), mailto reply, subscriber list with copy-emails helper.
- **Store settings**: store profile, logo/favicon, contact details, socials, shipping charge/threshold, legal policies, change password, create team members by role.
- **Payment settings**: COD/UPI/Razorpay toggles, UPI ID/payee, COD limit, instructions, and environment/flag checks.
- **Customisation**: typography, default theme, theme toggle, hero layout, radius, announcement ticker, brand colours with live preview.

---

## Tech stack

- Next.js 16 (Turbopack), React 19, TypeScript
- Tailwind CSS v4 + custom brand tokens (Cream `#F7EEDD`, Espresso `#291D1D`, Plum `#8E2676`, Sunshine `#F3B01C`, Crimson `#EE342F`)
- Framer Motion for subtle reveals; reduced-motion aware
- Convex (local anonymous deployment or Convex Cloud) for database, file storage, actions and HTTP endpoints
- React Hook Form + Zod, Recharts, Sonner, Lucide icons, Radix UI primitives

---

## Getting started

### 1. Install dependencies

```bash
npm install
```

### 2. Start Convex

The project is already wired for a **local anonymous Convex deployment** (no Convex account needed):

```bash
npx convex dev
```

This runs a local backend (default `http://127.0.0.1:3210`, site `:3211`, dashboard `http://127.0.0.1:6790`), pushes `convex/` functions, and writes `.env.local` with `CONVEX_DEPLOYMENT`, `NEXT_PUBLIC_CONVEX_URL` and `NEXT_PUBLIC_CONVEX_SITE_URL`. Stop it once setup and seeding are done: `npm run dev` starts both this backend and the website.

To use Convex Cloud instead, run `npx convex login` then `npx convex dev --configure=existing` / `npx convex dev` and select your project.

### 3. Seed demo data (first run)

```bash
npx convex run seed:run
```

Seeds categories, products, variants, homepage content, collections, coupons and sample reviews/orders.

### 4. Start the app

```bash
npm run dev
```

Open `http://localhost:3000` for the storefront and `http://localhost:3000/admin` for the dashboard.

### 5. Create the owner account

There is no default password. Create the first owner once, with a strong password of your own:

```bash
npx convex run authNode:bootstrapAdmin '{"name":"Store Owner","email":"you@example.com","password":"<strong password>"}'
```

Add `--prod` to create it on the live backend. Never commit passwords to this repository.

## Going live (Vercel + Convex)

The live site needs a cloud Convex backend; a local one is reachable only from your own computer.
`vercel.json` deploys the backend and builds the site against it. In Vercel, add the environment variable
`CONVEX_DEPLOY_KEY` (Production) with a production deploy key from the Convex dashboard. Without it the build fails on
purpose, and Vercel keeps serving the previous version.

---

## Environment variables

`.env.local` is generated by Convex for the basics:

```env
CONVEX_DEPLOYMENT=
NEXT_PUBLIC_CONVEX_URL=
NEXT_PUBLIC_CONVEX_SITE_URL=
```

Optional — configure in **Convex environment** (not the Next.js `.env.local`) so secrets stay server-side:

```bash
npx convex env set RAZORPAY_KEY_ID rzp_test_xxx
npx convex env set RAZORPAY_KEY_SECRET xxx
npx convex env set RAZORPAY_WEBHOOK_SECRET xxx
```

- `RAZORPAY_KEY_ID` — public key id (can also be entered in Admin → Payment settings; env is used as fallback).
- `RAZORPAY_KEY_SECRET` — required for Razorpay signature verification. The Payment settings page warns if missing.
- `RAZORPAY_WEBHOOK_SECRET` — optional but recommended. Webhook URL: `https://<your-deployment>.convex.site/razorpay-webhook` (for local: `http://127.0.0.1:3211/razorpay-webhook`); subscribe to `payment.captured` / `payment.failed` events.

If Razorpay keys are absent, COD and manual UPI still work. Toggle methods in **Admin → Payment settings**.

---

## Page map

**Storefront**: `/`, `/shop`, `/product/[slug]`, `/collections`, `/collections/[slug]`, `/cart`, `/checkout`, `/order/[orderNumber]`, `/track-order`, `/wishlist`, `/account`, `/about`, `/contact`, `/shipping`, `/returns`, `/privacy`, `/terms`.

**Admin**: `/admin/login`, `/admin` (dashboard), `/admin/products`, `/admin/inventory`, `/admin/offers`, `/admin/orders`, `/admin/payment-verification`, `/admin/customers`, `/admin/content`, `/admin/reviews`, `/admin/messages`, `/admin/settings`, `/admin/payment-settings`, `/admin/customise`.

---

## How orders & payments work

1. `orders.createOrder` validates the cart server-side against product/variant prices, applies an active coupon, computes shipping (free above the configured threshold), checks COD limits, **reserves stock atomically**, creates the order with an unguessable `accessToken`, and records the payment transaction.
2. **COD**: order proceeds to confirmation; stock reserved. Admin packs/ships/delivers.
3. **UPI manual**: order transaction is `awaiting_verification`. Customer submits UTR + optional proof (uploaded via Convex storage). Admin approves (marks paid, order confirmed) or rejects from **Payment verification** (optionally cancel + restock).
4. **Razorpay**: `paymentsNode.createRazorpayOrder` creates the Razorpay order (amount in paise); browser opens Razorpay Checkout; `paymentsNode.verifyRazorpayPayment` verifies the HMAC signature server-side and marks the order paid. Webhook processing is available at `/razorpay-webhook`. Prepaid orders cannot be marked shipped until paid.
5. Cancelling an order restores stock (unless already shipped/delivered) and records an audit entry.
6. Order access tokens are persisted in the customer's browser (`localStorage` key `fcom_order_tokens`) keyed by order number; the order page also supports lookup with the order number + phone.

---

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Production build |
| `npm run start` | Serve production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run dev:backend` | Convex backend only |
| `npm run dev:web` | Next.js only (needs the backend already running) |

### Useful Convex commands

```bash
npx convex run seed:run                       # seed demo data (idempotent-ish; skips if products exist)
npx convex env list                           # list Convex env vars
npx convex logs                               # stream backend logs
```

---

## Project structure

```
app/
  (storefront)/          # public shop, cart, checkout, order, policies, account…
  admin/
    login/               # admin sign-in
    (panel)/             # protected admin pages + layout guard
  api/placeholder/       # generated placeholder artwork endpoint
  globals.css            # brand tokens, utilities, animations
components/
  admin/                 # admin shell, provider, UI kit, content editors
  site/                  # storefront sections, header/footer, product & cart pieces
  site-provider.tsx      # storefront config, theme & customisation provider
  ui.tsx                 # shared Radix-based UI primitives
convex/
  schema.ts              # all tables, validators and indexes
  auth.ts / authNode.ts  # admin sessions (queries/mutations + Node actions)
  catalog.ts             # storefront catalogue queries
  orders.ts              # order creation, lookup, cancellation
  payments.ts / paymentsNode.ts / http.ts  # Razorpay + webhook
  content.ts / messages.ts / reviews.ts / wishlist.ts / files.ts
  admin*.ts              # token-protected admin APIs
  seed.ts                # demo data + initial admin bootstrap
  lib/                   # validators, auth helpers, order helpers
lib/
  utils.ts               # formatting, status labels
public/favicon.svg
```

---

## Verification

```bash
npm run typecheck   # passes
npm run build       # passes (33 routes)
```

Suggested manual smoke test:

1. Storefront: browse `/shop`, open a product, add to cart, apply a coupon, place a COD order, open `/order/<orderNumber>`.
2. Place a UPI order, upload proof, then approve it in **Admin → Payment verification** and confirm the order becomes paid/confirmed.
3. If Razorpay keys are set, place a Razorpay test order and verify signature success; test the webhook with Razorpay's test tool.
4. Admin: sign in, create/edit a product and adjust stock, update homepage content/banners/collections, moderate a review, reply to a contact message, change store/payment settings and customisation, then confirm changes on the storefront.

---

## Notes

- This workspace's local `.env.local` and `.git` state may be tied to the machine; for a fresh checkout copy `.env.example` and run `npx convex dev` to regenerate the Convex URLs.
- Backup/export your Convex deployment before destructive changes (`npx convex export --path backup.zip`).
#   F C O M - K I D S  
 