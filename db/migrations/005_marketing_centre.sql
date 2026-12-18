-- RUPHL Phase 7: Seller Marketing Centre
-- Safe to run repeatedly. Adds promotions, affiliate/referral, retention,
-- SEO and marketing-activity tables to the relational schema.
-- The runtime layer persists these as JSONB documents in ruphl_records
-- (collections registered in lib/db.ts); this migration is the relational
-- target for Supabase/Postgres. Apply with: npm run db:migrate
-- The app enforces seller isolation and authorization in application code.

-- ---------- promotion types ----------
DO $$ BEGIN CREATE TYPE promotion_type AS ENUM ('percent','fixed','bogo','bundle','minimum_order','flash_sale'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------- promotions (superset of coupons) ----------
CREATE TABLE IF NOT EXISTS promotions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  code TEXT NOT NULL CHECK (code = upper(code)),
  type promotion_type NOT NULL,
  value NUMERIC(12,2) NOT NULL CHECK (value > 0),
  value2 NUMERIC(12,2),                       -- bogo: free qty per buy qty | bundle: discount percent on bundle
  max_discount_kobo BIGINT,
  min_order_kobo BIGINT,                      -- minimum order to qualify (kobo)
  starts_at TIMESTAMPTZ,                      -- campaign start
  ends_at TIMESTAMPTZ,                        -- campaign expiry
  usage_limit INT CHECK (usage_limit IS NULL OR usage_limit >= 0),
  per_user_limit INT CHECK (per_user_limit IS NULL OR per_user_limit >= 0),
  first_order_only BOOLEAN NOT NULL DEFAULT false,
  scope_category TEXT,
  scope_product_ids UUID[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  redeemed_count INT NOT NULL DEFAULT 0 CHECK (redeemed_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT promotions_dates_valid CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);
CREATE UNIQUE INDEX IF NOT EXISTS promotions_code_idx ON promotions (code);
CREATE INDEX IF NOT EXISTS promotions_seller_idx ON promotions (seller_id);
CREATE INDEX IF NOT EXISTS promotions_active_idx ON promotions (seller_id, is_active);

-- ---------- promotion redemptions ----------
CREATE TABLE IF NOT EXISTS promotion_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  promotion_id UUID NOT NULL REFERENCES promotions(id) ON DELETE CASCADE,
  order_id UUID NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  discount_kobo BIGINT NOT NULL CHECK (discount_kobo >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS promotion_redemptions_promotion_idx ON promotion_redemptions (promotion_id);
CREATE INDEX IF NOT EXISTS promotion_redemptions_user_idx ON promotion_redemptions (user_id);

-- ---------- affiliate programmes ----------
CREATE TABLE IF NOT EXISTS affiliate_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Affiliate Programme',
  commission_percent NUMERIC(5,2) NOT NULL DEFAULT 5 CHECK (commission_percent >= 0 AND commission_percent <= 100),
  commission_kobo_flat BIGINT NOT NULL DEFAULT 0 CHECK (commission_kobo_flat >= 0),
  cookie_days INT NOT NULL DEFAULT 30 CHECK (cookie_days > 0 AND cookie_days <= 365),
  min_payout_kobo BIGINT NOT NULL DEFAULT 0 CHECK (min_payout_kobo >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  terms TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS affiliate_programs_seller_idx ON affiliate_programs (seller_id);

-- ---------- affiliate tracking links ----------
CREATE TABLE IF NOT EXISTS affiliate_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES affiliate_programs(id) ON DELETE CASCADE,
  seller_id UUID NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  affiliate_id UUID REFERENCES users(id) ON DELETE SET NULL,
  code TEXT NOT NULL UNIQUE CHECK (code = upper(code)),
  url_slug TEXT NOT NULL UNIQUE,
  target_url TEXT NOT NULL DEFAULT '',
  clicks INT NOT NULL DEFAULT 0 CHECK (clicks >= 0),
  conversions INT NOT NULL DEFAULT 0 CHECK (conversions >= 0),
  commission_owed_kobo BIGINT NOT NULL DEFAULT 0 CHECK (commission_owed_kobo >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS affiliate_links_code_idx ON affiliate_links (code);
CREATE INDEX IF NOT EXISTS affiliate_links_slug_idx ON affiliate_links (url_slug);
CREATE INDEX IF NOT EXISTS affiliate_links_seller_idx ON affiliate_links (seller_id);

-- ---------- affiliate conversions ----------
CREATE TABLE IF NOT EXISTS affiliate_conversions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id UUID NOT NULL REFERENCES affiliate_links(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  seller_id UUID NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  attributed_kobo BIGINT NOT NULL CHECK (attributed_kobo >= 0),
  commission_kobo BIGINT NOT NULL DEFAULT 0 CHECK (commission_kobo >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','paid','reversed')),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS affiliate_conversions_link_idx ON affiliate_conversions (link_id);
CREATE INDEX IF NOT EXISTS affiliate_conversions_order_idx ON affiliate_conversions (order_id);
CREATE INDEX IF NOT EXISTS affiliate_conversions_status_idx ON affiliate_conversions (status);

-- ---------- customer segments ----------
CREATE TABLE IF NOT EXISTS customer_segments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  rule JSONB NOT NULL DEFAULT '{}'::jsonb,
  member_count INT NOT NULL DEFAULT 0 CHECK (member_count >= 0),
  is_dynamic BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS customer_segments_seller_idx ON customer_segments (seller_id);

-- ---------- retention campaigns ----------
DO $$ BEGIN CREATE TYPE retention_type AS ENUM ('abandoned_cart','back_in_stock','follow_up','repeat_offer','new_product_announcement'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE retention_status AS ENUM ('draft','scheduled','active','paused','completed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS retention_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  segment_ids UUID[] NOT NULL DEFAULT '{}',
  type retention_type NOT NULL,
  status retention_status NOT NULL DEFAULT 'draft',
  subject TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  channels TEXT[] NOT NULL DEFAULT '{}',
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  sent_count INT NOT NULL DEFAULT 0 CHECK (sent_count >= 0),
  conversion_count INT NOT NULL DEFAULT 0 CHECK (conversion_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS retention_campaigns_seller_idx ON retention_campaigns (seller_id);

-- ---------- abandoned cart recovery ----------
CREATE TABLE IF NOT EXISTS abandoned_cart_recovery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  seller_id UUID NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  recovered_order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  reminder_count INT NOT NULL DEFAULT 0 CHECK (reminder_count >= 0),
  last_reminder_at TIMESTAMPTZ,
  recovered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS abandoned_cart_recovery_seller_idx ON abandoned_cart_recovery (seller_id);
CREATE INDEX IF NOT EXISTS abandoned_cart_recovery_cart_idx ON abandoned_cart_recovery (cart_id);

-- ---------- SEO settings ----------
CREATE TABLE IF NOT EXISTS seo_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL DEFAULT 'product',
  target_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  og_image TEXT,
  noindex BOOLEAN NOT NULL DEFAULT false,
  canonical_url TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS seo_settings_target_idx ON seo_settings (target_type, target_id);
CREATE INDEX IF NOT EXISTS seo_settings_seller_idx ON seo_settings (seller_id);

-- ---------- marketing activity log ----------
CREATE TABLE IF NOT EXISTS marketing_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL DEFAULT '',
  target_id TEXT NOT NULL DEFAULT '',
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS marketing_activities_seller_idx ON marketing_activities (seller_id, created_at DESC);

-- ---------- webhook event types: promotion & campaign events ----------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'promotion.created' AND enumtypid = 'webhook_event_type'::regtype) THEN
    ALTER TYPE webhook_event_type ADD VALUE 'promotion.created';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'campaign.created' AND enumtypid = 'webhook_event_type'::regtype) THEN
    ALTER TYPE webhook_event_type ADD VALUE 'campaign.created';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'campaign.completed' AND enumtypid = 'webhook_event_type'::regtype) THEN
    ALTER TYPE webhook_event_type ADD VALUE 'campaign.completed';
  END IF;
END $$

-- ---------- updated_at triggers ----------
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['promotions','promotion_redemptions','affiliate_programs','affiliate_links','affiliate_conversions','customer_segments','retention_campaigns','abandoned_cart_recovery','seo_settings','marketing_activities']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I_set_updated_at ON %I', t, t);
    EXECUTE format('CREATE TRIGGER %I_set_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t, t);
  END LOOP;
END $$;

-- ---------- Row Level Security ----------
-- Service-role only; the RUPHL server enforces authorization in application code.
ALTER TABLE promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE promotion_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE affiliate_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE affiliate_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE affiliate_conversions ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE retention_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE abandoned_cart_recovery ENABLE ROW LEVEL SECURITY;
ALTER TABLE seo_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketing_activities ENABLE ROW LEVEL SECURITY;
