-- RUPHL marketplace database (PostgreSQL 14+)
-- The application stores each marketplace entity as a JSONB document row in
-- ruphl_records, keyed by (collection, id). This keeps the data layer identical
-- across the local file fallback and production Postgres, and JSONB allows
-- efficient GIN indexing if/when query patterns grow.
-- Run this once against your database, or let the app create it on first use
-- (CREATE TABLE IF NOT EXISTS in lib/db.ts).
CREATE TABLE IF NOT EXISTS ruphl_records (
  collection  TEXT NOT NULL,
  id          TEXT NOT NULL,
  data        JSONB NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (collection, id)
);
CREATE INDEX IF NOT EXISTS ruphl_records_collection_idx ON ruphl_records (collection);
CREATE INDEX IF NOT EXISTS ruphl_records_data_gin ON ruphl_records USING GIN (data);

-- Collections: users, sellers, products, orders, reviews, categories, settings, carts
-- Example: query live products
-- SELECT data FROM ruphl_records WHERE collection = 'products' AND data->>'status' = 'ACTIVE';
