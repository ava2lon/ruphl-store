# RUPHL Backend — Phase 3 Completion Report

Multi-vendor marketplace backend on the existing Next.js/TypeScript stack.
The Apple-inspired frontend (Phases 1–2) is preserved; this phase completes
the server-side infrastructure behind it.

## 1. Database schema

Two layers, both PostgreSQL-bootstrapped:

- **Runtime store (active today):** `lib/db.ts` persists every marketplace
  record as a JSONB document row in `ruphl_records (collection, id, data)`
  when `DATABASE_URL` is set (Neon/Supabase/Vercel Postgres), with a
  server-side JSON-file fallback for local development only. Collections:
  `users, sellers, products, orders, reviews, categories, settings, carts,
  payments, webhook_events, inventory_movements, audit_logs, tokens, coupons`.
  Existing production data is never overwritten by migrations.
- **Relational schema (migration-ready):**
  `db/migrations/001_relational_schema.sql` (450 lines) defines the fully
  normalized Supabase/Postgres schema: `users`, `profiles`, `roles` +
  `role_permissions`, `sellers` (stores with logo/banner/commission override),
  `categories`, `products`, `product_images`, `product_variants` (SKU unique,
  `stock >= 0` check), `inventory_movements` (append-only ledger),
  `carts`/`cart_items` (unique per cart+variant), `wishlist_items`,
  `shipping_addresses`, `orders`, `order_items` (line-total check),
  `order_suborders` (per-seller fulfilment + commission snapshot),
  `shipments`, `payments` (`UNIQUE(provider, reference)`),
  `webhook_events` (`UNIQUE(provider, event_key)` for idempotency),
  `reviews` (1–5 check, one per user+product), `coupons` +
  `coupon_redemptions`, `commission_records`, `settings`, `audit_logs`,
  `password_reset_tokens`, `email_verification_tokens`. Money is BIGINT kobo.
  `updated_at` is trigger-maintained; FKs cascade/set-null appropriately.
  Apply with `npm run db:migrate` (`scripts/migrate.mjs`, tracked in
  `schema_migrations`, transactional per file). RLS is enabled on all tables;
  client policies for Supabase Auth are created when the `auth` schema exists,
  and payments/webhooks/audit/tokens/settings intentionally have **no**
  client policies (service-role only). Not yet applied to a hosted database
  from this environment — no database credentials were available here.

## 2. Authentication

- Register (customer or seller; seller starts `PENDING` admin approval),
  login/logout, `GET/PATCH /api/auth/me` profile management.
- Passwords: scrypt + per-password salt (`lib/auth.ts`); sessions are
  HMAC-signed, httpOnly cookies (7-day).
- **Password recovery:** `POST /api/auth/forgot-password` +
  `/auth/reset-password` page. Only SHA-256 hashes of single-use,
  1-hour tokens are stored; responses are enumeration-safe.
- **Email verification:** issued at registration, `POST /api/auth/verify-email`
  + `/auth/verify-email` page, resend from account page; `emailVerified` is
  exposed on the profile. Mail goes through Resend (`lib/mail.ts`) when
  `RESEND_API_KEY` is set, otherwise it is logged (dev). For local testing
  only, `RUPHL_EXPOSE_DEV_TOKENS=1` returns tokens in API responses — never
  set this in production.

## 3. Roles & permissions

Roles `customer (BUYER) / seller (SELLER) / admin (ADMIN)` are enforced
server-side in every route (never UI-only): buyers see only their orders/
wishlist/profile; sellers only their store, products, assigned order lines
and analytics (`sellerId` scoping in `app/api/seller/overview`,
`app/api/orders`, `app/api/products/[id]`); admins only via
`adminOnly()` checks. The permission matrix is seeded into
`role_permissions` in the relational migration. Sensitive mutations write
`audit_logs` (admin actions, product edits, order status, payments, auth).

## 4. Seller dashboard (`/seller`, `/api/seller/overview`)

Overview (gross sales, commission %, payout estimate, orders by status,
6-month revenue series, top products, low-stock alerts, recent inventory
movements), product list with create/edit/delete (`/seller/products/new`,
`/[id]/edit`, variants + stock, specs, image upload), order fulfilment
(seller-scoped status + tracking — updates only their sub-order),
store-profile editing, storefront link. Unapproved sellers cannot list.

## 5. Admin dashboard (`/admin`, `/api/admin`)

Sales/orders/users/sellers totals, pending seller + product queues with
approve/reject/moderate, order monitoring, user role management,
category management (`/api/categories`), commission configuration,
coupon create/delete, recent payments ledger, inventory movements and
audit trail in the API payload. All actions are authorized and audited.

## 6. Products & inventory

DB-backed products: name, unique slug, brand, category, price + compare-at,
images, variants (label/colour/modifier/SKU/stock), specs, featured/new,
seller, status (`DRAFT → PENDING_REVIEW → ACTIVE`, admin-moderated).
Updates are whitelist-sanitized (`lib/products.ts` — no mass assignment;
sellers cannot set featured/seller ownership). Stock is floored at zero,
validated at cart/order time, decremented only when payment is verified,
restored on cancellation of paid orders, and **every** change is recorded
in `inventory_movements` (ORDER_PAID / ORDER_CANCELLED / STOCK_ADJUSTED).

## 7. Cart & orders

Persistent server-side carts (user or guest cookie), variant/stock
validation, fully server-side repricing (browser prices never trusted).
Orders snapshot items, seller sub-orders with commission rates frozen at
order time, shipments, timeline, shipping address and totals
(subtotal − coupon discount + shipping). Multi-seller orders produce one
sub-order + shipment record per seller; a seller advancing fulfilment only
moves their own sub-order, and the parent order mirrors status when all
sellers agree. Optional coupon codes (`couponCode`) are validated and
redeemed server-side with usage limits/expiry.

## 8. Payments — status: ready, not live-verified

Paystack and Flutterwave initialization, server-side verification
(amount + currency must match the order total exactly) and signed webhooks
(Paystack HMAC-SHA512; Flutterwave `verif-hash` + transaction re-verify).
Orders are marked paid **only** after server-side provider confirmation —
never on redirect. Every verified payment lands in the `payments` ledger;
webhook events are deduplicated in `webhook_events` (provider + event key),
so replays are no-ops returning `{ duplicate: true }`. Without
`PAYSTACK_SECRET_KEY`/`FLUTTERWAVE_SECRET_KEY` initialization returns 503
and orders stay `PENDING_PAYMENT` — no transaction is ever simulated. A
live end-to-end payment still requires real provider credentials.

## 9. Storage

`POST /api/uploads` (seller/admin only) validates MIME (PNG/JPEG/WebP/GIF/
AVIF) and size (≤2MB) server-side. With `SUPABASE_URL` +
`SUPABASE_SERVICE_ROLE_KEY` configured, images are uploaded to Supabase
Storage (`SUPABASE_STORAGE_BUCKET`, default `product-images`) and the
public URL stored on the product; otherwise the validated data URL is
stored inline (previous behaviour, documented for launch-scale limits).
The seller product form uses this endpoint with an inline fallback.

## 10. Security extras

Rate limiting (`lib/ratelimit.ts`, per-IP buckets → 429) on login (20/min),
register (5/min), forgot/reset (3–5/min), verification resend and payment
initialization (10/min). Webhook signatures use constant-time comparison.
Admin/seller routes re-check roles server-side on every request.

## 11. Environment variables required

| Variable | Required | Purpose |
|---|---|---|
| `AUTH_SECRET` | production | Session signing secret |
| `DATABASE_URL` | production | Postgres (Neon/Supabase/Vercel) |
| `PAYSTACK_SECRET_KEY` | for Paystack | Server-side only |
| `FLUTTERWAVE_SECRET_KEY`, `FLUTTERWAVE_WEBHOOK_SECRET` | for Flutterwave | Server-side only |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | optional | Storage uploads |
| `RESEND_API_KEY`, `MAIL_FROM` | optional | Real reset/verification email |
| `RUPHL_EXPOSE_DEV_TOKENS=1` | dev only | Smoke-test token echo |
| `SEED_DEMO=false` | optional | Skip demo seed data |

See `.env.example`.

## 12. Tests and results

- `scripts/smoke.mjs` extended (39 assertions, all passing against a fresh
  seeded server): registration/login (bad + good), email verification,
  password reset + single-use token + new-password login, catalogue/cart/
  order flow, multi-seller sub-orders, coupon creation + server-side
  discount, payment-init 503 without keys (honest pending state), Paystack
  webhook bad-signature 401, seller product → admin approval → visible,
  seller restock → inventory movement recorded, image upload accepted /
  non-image rejected, reviews, wishlist, over-stock rejection, pending
  seller gating, login rate-limit 429.
- `npm run build` exit 0 (33 routes), `tsc --noEmit` exit 0,
  ESLint 0 errors (24 pre-existing warnings).

## 13. Remaining issues / next steps

1. **Relational cutover:** runtime still uses the JSONB record store on
   Postgres; the normalized schema is migration-ready (`npm run db:migrate`)
   but repointing repositories to per-table SQL queries is a follow-up that
   needs a live database to validate against. No hosted DB credentials were
   available in this environment, so the migration was not executed live.
2. **Live payments:** needs real Paystack/Flutterwave keys + webhook URLs in
   provider dashboards, then an end-to-end test charge.
3. **Email delivery:** needs a Resend account + verified sending domain;
   until then reset/verification mail is console-logged (dev tokens only via
   the explicit dev flag).
4. **Supabase Storage:** needs project URL/service key and a
   `product-images` bucket; inline data-URL fallback works meanwhile.
5. Rate limiter and the local file fallback are per-instance; both are
   documented dev/single-instance trade-offs (use Redis + `DATABASE_URL`
   in production). Stateless HMAC sessions cannot be revoked server-side
   before expiry (password reset does not kill other sessions).

## 14. Phase 4 — Payments & order fulfillment

### Payments (Paystack primary, Flutterwave alternative)
- Initialization, server-side verification, HMAC/verif-hash webhook signature
  checks, amount+currency validation, and idempotent webhook processing via a
  `webhook_events` ledger. Orders are marked paid only from provider
  verification/webhook (status `PROCESSING` = paid, Phase 3 compatibility).
  `charge.failed`/`charge.abandoned` events record a failed payment and notify
  the buyer; they never change order state.
- Refunds are provider-initiated: admin approves a requested refund →
  provider refund API (`paystackRefund`/`flutterwaveRefund`) → order completes
  only on `refund.success` webhook or an explicit admin completion check.
  Commission reversals (proportional) and inventory restoration happen in
  `finalizeRefund` (`lib/finance.ts`).
- **Status:** implemented and unit/smoke-tested for signature, amount and
  idempotency paths. NOT live-verified — no provider credentials exist in the
  dev environment; without keys the checkout honestly saves orders as
  pending-payment (503 from initialize), never a fake success.

### Multi-vendor orders & commissions
- One checkout creates a parent order plus per-seller suborders
  (`buildSuborders`), each with per-line commission snapshots
  (`commissionLines[]`: rule type/value, source, amount) and seller payout.
- Commission resolution: seller override → category rule → default; rules are
  percent or fixed-per-unit, configurable via admin `set-commission-rules`
  (also `settings.commissionPercent` for the default). Snapshots are stored on
  the order, so historical payouts never change when rates change.
- Commission records are written idempotently on payment
  (`recordCommissionsForOrder`) and reversed proportionally on refunds.

### Seller payouts
- Sellers save an encrypted payout bank profile (AES-256-GCM, key derived from
  `AUTH_SECRET`; only last-4 ever returned), optionally name-verified via
  Paystack resolve-account when keys exist.
- Balances are computed server-side (`sellerBalances`): pending = paid but not
  delivered (net of commission); available = delivered net − payouts reserved
  (requested/approved/transfer_initiated) − paid out.
- Flow: seller requests (idempotency-key protected, amount ≤ available) →
  admin approves/rejects → admin initiates a Paystack transfer (only with
  `PAYSTACK_TRANSFER_ENABLED=1` + valid key) or settles manually → admin marks
  paid with the bank reference. **No automatic payouts.**

### Shipping
- Settings-driven fees (`settings.shipping`: standard/express/pickup fees,
  free-above threshold, optional per-state overrides) via `lib/shipping.ts`,
  Nigerian state list (36 + FCT), business-day delivery estimates stored on
  the order as `shippingBreakdown`. Shipments are fulfillment records with
  tracking/carrier; no external carrier API is integrated (no credentials) —
  the settings + shipment-record shape is the integration seam for
  Shipbubble-style providers.

### Order state machine, refunds, notifications, finance
- Strict validated transitions (single-step forward, cancellable only before
  dispatch), seller moves only their suborder, parent mirrors when all
  suborders agree. Full history with actor id/role. Buyer actions:
  request-refund, confirm-delivery.
- Notifications are persisted records (in-app + email when Resend is set)
  for payment, order, assignment, dispatch, delivery, refund and payout
  events; `POST /api/notifications/process` (admin or `CRON_SECRET` bearer)
  retries queued mail.
- Admin Finance tab + `GET /api/admin/finance?from&to`: GMV, successful
  payments, net platform revenue, seller payables, pending payouts, refund
  totals, payment failures, recent transactions. `reconcile-payments`
  re-verifies pending provider transactions server-side.
- Relational migration `db/migrations/002_payments_fulfillment.sql` covers
  refund/payout/notification tables, commission reversal columns, order
  idempotency indexes and RLS. **Not executed live** (no hosted DB
  credentials in the dev environment); run `npm run db:migrate` with
  `DATABASE_URL` set.
