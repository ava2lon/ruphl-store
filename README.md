# RUPHL — ruphl.store marketplace

A complete Apple Store–style ecommerce marketplace built with Next.js 16 (App Router), TypeScript, Tailwind CSS v4 and a PostgreSQL-backed data layer. Original RUPHL branding throughout; no Apple trademarks or logos are used.

## What is implemented

**Storefront (Apple Store–style experience)**
- Sticky translucent navigation: RUPHL, Store, Categories (mega-menu), New Arrivals, Featured, Deals, animated search with live suggestions, account, and shopping bag with live count. Mobile menu included.
- Homepage: large promotional hero, four promotional tiles, "The latest" product rail, category collections, featured product grid, trust/help section, Apple-style footer with footnotes.
- Catalogue (`/store`): category, brand, max-price, in-stock and text search filters, 5 sort orders, pagination, responsive product cards (image, rating, colours, discount, monthly-price estimate, Add to Bag, wishlist).
- Product pages (`/store/[slug]`): image gallery, colour swatches and configuration options that update price/stock/SKU, quantity selector, Add to Bag / Buy Now, delivery & returns info, tech specs, reviews (read + write), related products, Product JSON-LD.
- Bag drawer + full bag page, wishlist, loading skeletons, `prefers-reduced-motion` support, SEO metadata, `sitemap.xml` / `robots.txt`.

**Buyer accounts** — register/sign in (scrypt password hashing, HMAC-signed httpOnly session cookie), profile & default address editing, server-side persistent cart (guest cookie or user), wishlist, checkout with address + delivery method, order history with tracking timeline, cancel unpaid orders, product reviews.

**Sellers** — seller registration creates a `PENDING` store; approved sellers get a dashboard (gross sales, commission, payout estimate, orders, top sellers, low-stock alerts), product create/edit (image URLs or uploads ≤2MB, variants with stock & price modifiers, specs) submitted for admin review, order fulfilment (status + tracking, data-isolated to their own items), and store-profile editing.

**Admin** — dashboard with marketplace analytics; approve/reject sellers; product moderation (status/delete); order management; user role management; category create/show/hide; commission % configuration.

**Legal pages (Phase 6)** — production-ready policy pages with Apple-style design:
- `/privacy` — Privacy Policy (NDPA-compliant): data collection, user rights, security, international transfers, children's privacy, contact.
- `/terms` — Terms of Use: marketplace model, purchase terms, seller obligations, prohibited conduct, IP, limitation of liability, governing law (Nigeria), arbitration.
- `/shipping` — Shipping Policy: Nigeria nationwide coverage, methods/timelines (Standard/Express/Same-Day/Pickup), multi-vendor order handling, tracking, restrictions, seller obligations.
- `/refund` — Refund & Returns Policy: 7-day return window, non-returnable items, process (initiation → approval → label → inspection → refund), partial refunds, order/seller cancellations, disputes, loyalty/coupon handling, commission reversal.
- All legal pages are included in `sitemap.xml`, linked in footer, and return 200 on production.

**Cart & checkout** — prices and stock are always re-validated and re-priced server-side from the database; orders are created as `PENDING_PAYMENT` and stock is decremented only after payment verification.

**Payments (never simulated)** — server-side Paystack (`/api/payments/paystack/initialize|verify|webhook`) and Flutterwave (`.../flutterwave/...`) integrations. Paystack webhooks are verified with HMAC-SHA512; Flutterwave transactions are verified server-to-server and amount/currency must match the order. If no provider key is configured, checkout returns a clear 503 and the order stays pending — no fake success.

## Architecture & database

- `lib/db.ts` — storage layer with two interchangeable backends behind one API (`dbAll/dbGet/dbPut/dbDelete`):
  - **Production:** PostgreSQL via `pg` when `DATABASE_URL` is set. Entities are stored as JSONB documents in `ruphl_records(collection, id, data, updated_at)` (see `db/schema.sql`; the table is also auto-created on first use).
  - **Local development:** a server-side JSON file (`data/store.json`, git-ignored; `/tmp/ruphl-store.json` on Vercel). This is a dev fallback only — set `DATABASE_URL` in production. The normalized relational schema (users, sellers, catalogue, inventory ledger, orders/sub-orders, payments, coupons, audit) lives in `db/migrations/001_relational_schema.sql` and applies with `npm run db:migrate`; see `docs/BACKEND.md`.
- `lib/data.ts` — seeding (idempotent) and domain queries (catalogue filtering/sorting, cart pricing, rating aggregation, payment-completion stock decrement).
- `lib/seed.ts` — 18-product catalogue, 8 categories, demo sellers/users and sample reviews.
- `lib/auth.ts` — password hashing, signed tokens, session/guest cookies. `lib/payments.ts` — provider clients (server-only). `lib/pricing.ts` — NGN formatting and shipping rules (free standard delivery ≥ ₦100,000).
- API routes under `app/api/**` enforce role-based access server-side (buyer/seller/admin) and seller data isolation.

## Demo accounts (seeded on a fresh database)

| Role | Email | Password |
|---|---|---|
| Buyer | `buyer@ruphl.store` | `Buyer123!` |
| Seller (approved, "Nova Supply") | `seller@ruphl.store` | `Seller123!` |
| Seller (pending application) | `pending@ruphl.store` | `Seller123!` |
| Admin | `admin@ruphl.store` | `Admin123!` |

⚠️ Change/remove these before production (set `SEED_DEMO=false` to skip seeding demo users, then create your real admin).

## Environment variables

See `.env.example`. Required in production: `AUTH_SECRET` (signs sessions), `DATABASE_URL` (Postgres), and at least one of `PAYSTACK_SECRET_KEY` / `FLUTTERWAVE_SECRET_KEY`. Optional: `FLUTTERWAVE_WEBHOOK_SECRET`, `NEXT_PUBLIC_SITE_URL`, `SEED_DEMO=false`.

Never expose provider secret keys in client code (`NEXT_PUBLIC_*`) or commit them.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill AUTH_SECRET at minimum
npm run dev                  # http://localhost:3000  (Turbopack)
# On Termux/ARM without native Turbopack bindings, use:
npm run dev -- --webpack     # dev with webpack
```

## Quality checks

```bash
npm run lint        # ESLint (0 errors; <img> optimisation warnings remain by design for dynamic/seller-uploaded images)
npm run typecheck   # tsc --noEmit
npm run build       # production build (webpack; works on Vercel and ARM)
npm run start       # serve the production build
npm run smoke       # end-to-end smoke test against the running server (SMOKE_BASE env)
```

Smoke coverage: homepage/catalogue/detail rendering, bad & good logins (buyer/seller/admin), server-side cart pricing, order creation in `PENDING_PAYMENT`, payment-init behaviour with/without provider keys, seller overview, admin overview. Phase 3 adds: email verification, password reset (single-use tokens), multi-seller sub-orders, coupons, inventory movements, image-upload validation, webhook signature rejection, and login rate limiting. Phase 4 adds: per-line commission snapshots (incl. category rules), order idempotency keys, strict fulfillment state-machine rejection, payout bank encryption + insufficient-balance rejection, seller notifications, admin finance dashboard and payment reconciliation. Phase 5 adds: scored search + popular searches, recommendations (trending/for-you/recent), review moderation + seller responses + duplicate/vote rules, wishlist price-drop alerts with guest sync, category/per-user/seller-scoped promotions, loyalty grant + redemption ledger, support tickets, seller promotions/CSV export/analytics, and admin funnel analytics — **89 assertions in total**.

## Deploy to Vercel

1. Push the repo to GitHub and import it in Vercel (framework preset: Next.js — `vercel.json` is included and pins `npm ci` / `npm run build` explicitly).
2. Set **Root Directory** to the repository root (`./`) in Vercel → Settings → General — this is where `package.json`, `vercel.json`, and the `app/` directory live. If a deployment fails with "Couldn't find any pages or app directory", the Root Directory is pointing at the wrong folder; set it back to `./` and redeploy.
3. Create a Postgres database (Neon/Supabase/Vercel Postgres) and set `DATABASE_URL`; optionally run `npm run db:migrate` to apply the relational schema (the app also creates its runtime table on first use).
4. Set `AUTH_SECRET`, `PAYSTACK_SECRET_KEY` and/or `FLUTTERWAVE_SECRET_KEY` (+ `FLUTTERWAVE_WEBHOOK_SECRET` if using Flutterwave webhooks) in Vercel → Settings → Environment Variables. Optional: `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` for image storage and `RESEND_API_KEY` for reset/verification email (see `.env.example` and `docs/BACKEND.md`).
5. In Paystack/Flutterwave dashboards, point webhooks at `https://<your-domain>/api/payments/paystack/webhook` (and `.../flutterwave/webhook`), and set success/redirect URLs to `/checkout/success`.
6. Rotate seeded demo passwords (or set `SEED_DEMO=false` and create your admin via the database/`/api`).

## Production status

- **Live URL**: https://ruphl-store.vercel.app
- **Build**: ✅ Passes (0 TypeScript errors, 0 ESLint errors)
- **Deploy**: ✅ Vercel auto-deploy on push to `main`
- **Legal pages**: ✅ All 4 live (Privacy, Terms, Shipping, Refund) — included in sitemap, linked in footer
- **Robots.txt**: ✅ Allows legal pages, disallows `/account`, `/seller`, `/admin`, `/checkout`, `/api/`

## Outstanding / production notes

- Image uploads are stored as data URLs (≤2MB) in the product record — fine for launch; move to object storage (S3/R2/Supabase Storage) for scale.
- Product images use plain `<img loading="lazy">` with Unsplash width parameters (dynamic seller/catalogue URLs); switching catalogue imagery to `next/image` with `remotePatterns` is a drop-in optimisation once all sources are trusted.
- Email (order confirmations/tracking) is not wired — order events are surfaced in-account; add Resend/SMTP using the order timeline events.
- Multi-seller orders share one order status (seller fulfilment updates the shared order); per-seller sub-orders are a natural next step.
- Relational DB migrations written but not executed (requires `DATABASE_URL`); app runs on JSONB `ruphl_records` table auto-created on first use.
- Rate limiter is in-memory per-instance; needs Redis/Upstash for multi-instance deployments.
- Payout transfers require `PAYSTACK_TRANSFER_ENABLED` and manual admin approval.
