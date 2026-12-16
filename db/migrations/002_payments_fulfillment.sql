-- RUPHL Phase 4: payments & fulfilment extensions (PostgreSQL 14+)
-- Adds refund/payout/notification tables, commission reversal columns,
-- seller payout bank fields, wider order statuses and order idempotency.
-- Safe to run after 001_relational_schema.sql; never drops existing data.

-- ---------- wider order lifecycle ----------
ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'ready_for_dispatch';
ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'out_for_delivery';
ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'refund_requested';
ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'partially_refunded';
ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'refunded';

-- ---------- orders: idempotency, shipping snapshot, refund totals ----------
ALTER TABLE orders ADD COLUMN IF NOT EXISTS idempotency_key TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refunded_total_kobo BIGINT NOT NULL DEFAULT 0 CHECK (refunded_total_kobo >= 0);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS estimated_delivery_from DATE;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS estimated_delivery_to DATE;
CREATE UNIQUE INDEX IF NOT EXISTS orders_idempotency_user_idx ON orders (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS orders_idempotency_guest_idx ON orders (guest_email, idempotency_key) WHERE idempotency_key IS NOT NULL AND user_id IS NULL;

-- ---------- commission reversals ----------
ALTER TABLE commission_records ADD COLUMN IF NOT EXISTS reversed_kobo BIGINT NOT NULL DEFAULT 0 CHECK (reversed_kobo >= 0);
ALTER TABLE commission_records ADD COLUMN IF NOT EXISTS lines JSONB NOT NULL DEFAULT '[]'::jsonb;

-- ---------- seller payout bank profile (account number encrypted) ----------
ALTER TABLE sellers ADD COLUMN IF NOT EXISTS payout_bank_name TEXT;
ALTER TABLE sellers ADD COLUMN IF NOT EXISTS payout_bank_code TEXT;
ALTER TABLE sellers ADD COLUMN IF NOT EXISTS payout_account_name TEXT;
ALTER TABLE sellers ADD COLUMN IF NOT EXISTS payout_account_last4 TEXT;
ALTER TABLE sellers ADD COLUMN IF NOT EXISTS payout_account_number_enc TEXT;
ALTER TABLE sellers ADD COLUMN IF NOT EXISTS payout_verified_status TEXT NOT NULL DEFAULT 'manual';

-- ---------- refunds ----------
CREATE TABLE IF NOT EXISTS refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  amount_kobo BIGINT NOT NULL CHECK (amount_kobo > 0),
  currency TEXT NOT NULL DEFAULT 'NGN',
  reason TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','initiated','completed','rejected')),
  requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  provider TEXT,
  provider_reference TEXT,
  restock BOOLEAN NOT NULL DEFAULT false,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS refunds_order_idx ON refunds (order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS refunds_status_idx ON refunds (status);
DROP TRIGGER IF EXISTS refunds_set_updated_at ON refunds;
CREATE TRIGGER refunds_set_updated_at BEFORE UPDATE ON refunds FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- seller payouts ----------
CREATE TABLE IF NOT EXISTS payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  amount_kobo BIGINT NOT NULL CHECK (amount_kobo > 0),
  currency TEXT NOT NULL DEFAULT 'NGN',
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','approved','transfer_initiated','paid','rejected')),
  reference TEXT NOT NULL UNIQUE,
  idempotency_key TEXT,
  provider_reference TEXT,
  bank_last4 TEXT NOT NULL DEFAULT '',
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payouts_seller_idx ON payouts (seller_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS payouts_idempotency_idx ON payouts (seller_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
DROP TRIGGER IF EXISTS payouts_set_updated_at ON payouts;
CREATE TRIGGER payouts_set_updated_at BEFORE UPDATE ON payouts FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- in-app notifications ----------
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  seller_id UUID REFERENCES sellers(id) ON DELETE CASCADE,
  audience_role TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  email_to TEXT NOT NULL DEFAULT '',
  email_status TEXT NOT NULL DEFAULT 'queued' CHECK (email_status IN ('queued','sent','logged','none')),
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_id, is_read, created_at DESC);

-- ---------- settings: shipping + commission rules ----------
INSERT INTO settings (key, value) VALUES
  ('main', '{"commissionRules":{"defaultPercent":10,"byCategory":{},"bySeller":{}},"shipping":{"standardFee":2500,"expressFee":6500,"pickupFee":0,"freeAbove":100000,"stateFees":{}}}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ---------- RLS ----------
ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
-- No client policies on refunds/payouts (service-role + server authorization
-- only). Notifications: owners may read their own rows when Supabase Auth
-- is present.
DO $$
BEGIN
  IF to_regclass('auth.users') IS NOT NULL THEN
    EXECUTE 'CREATE POLICY notifications_own_read ON notifications FOR SELECT TO authenticated USING (user_id = auth.uid())';
    EXECUTE 'CREATE POLICY notifications_own_update ON notifications FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid())';
  END IF;
END $$;
