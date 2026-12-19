import fs from "node:fs";
import path from "node:path";
import type { Pool } from "pg";

export type Rec = Record<string, any>;
export const COLLECTIONS = ["users", "sellers", "products", "orders", "reviews", "categories", "settings", "carts", "payments", "webhook_events", "inventory_movements", "audit_logs", "tokens", "coupons", "refunds", "payouts", "notifications", "commission_records", "loyalty_txns", "support_tickets", "events", "collections", "api_keys", "webhook_endpoints", "webhook_deliveries", "rate_limit_buckets", "idempotency_keys", "marketing_campaigns", "marketing_events", "social_shares", "affiliate_links", "abandoned_cart_recovery", "retention_campaigns", "promotions", "promotion_redemptions", "customer_segments", "seo_settings", "affiliate_programs", "affiliate_conversions", "marketing_activities", "digital_files", "digital_downloads", "order_fulfilments"] as const;
export type Collection = (typeof COLLECTIONS)[number];
function assertCol(c: string): Collection { if (!(COLLECTIONS as readonly string[]).includes(c)) throw new Error("Unknown collection " + c); return c as Collection; }

const databaseUrl = process.env.DATABASE_URL;
let pool: Pool | null = null;
async function getPool(): Promise<Pool> {
  if (!pool) {
    const pg = await import("pg");
    pool = new pg.Pool({ connectionString: databaseUrl, ssl: process.env.PGSSLMODE === "disable" ? false : { rejectUnauthorized: false }, max: 5 });
    await pool.query(`CREATE TABLE IF NOT EXISTS ruphl_records (collection TEXT NOT NULL, id TEXT NOT NULL, data JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (collection, id))`);
    await pool.query(`CREATE INDEX IF NOT EXISTS ruphl_records_collection_idx ON ruphl_records (collection)`);
  }
  return pool;
}

// ---- File fallback (local development only; production must set DATABASE_URL) ----
type FileDb = Record<string, Record<string, Rec>>;
let fileCache: FileDb | null = null;
let queue: Promise<void> = Promise.resolve();
function filePath() {
  if (process.env.RUPHL_DATA_FILE) return process.env.RUPHL_DATA_FILE;
  if (process.env.VERCEL) return "/tmp/ruphl-store.json";
  return path.join(process.cwd(), "data", "store.json");
}
function loadFile(): FileDb {
  if (fileCache) return fileCache;
  let db: FileDb;
  try { db = JSON.parse(fs.readFileSync(filePath(), "utf8")) as FileDb; } catch { db = {} as FileDb; }
  for (const c of COLLECTIONS) db[c] = db[c] || {};
  fileCache = db;
  return fileCache;
}
function saveFile() {
  const run = () => {
    const p = filePath(); fs.mkdirSync(path.dirname(p), { recursive: true });
    const tmp = p + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(fileCache)); fs.renameSync(tmp, p);
  };
  queue = queue.then(run, run); return queue;
}

export async function dbAll(col: Collection): Promise<Rec[]> {
  assertCol(col);
  if (databaseUrl) { const p = await getPool(); const r = await p.query("SELECT data FROM ruphl_records WHERE collection=$1 ORDER BY updated_at DESC", [col]); return r.rows.map((x: any) => x.data); }
  return Object.values(loadFile()[col]);
}
export async function dbGet(col: Collection, id: string): Promise<Rec | null> {
  assertCol(col);
  if (databaseUrl) { const p = await getPool(); const r = await p.query("SELECT data FROM ruphl_records WHERE collection=$1 AND id=$2", [col, id]); return r.rows[0]?.data ?? null; }
  return loadFile()[col][id] ?? null;
}
export async function dbPut(col: Collection, id: string, data: Rec): Promise<Rec> {
  assertCol(col);
  if (databaseUrl) { const p = await getPool(); await p.query("INSERT INTO ruphl_records(collection,id,data,updated_at) VALUES($1,$2,$3::jsonb,now()) ON CONFLICT(collection,id) DO UPDATE SET data=EXCLUDED.data, updated_at=now()", [col, id, JSON.stringify(data)]); return data; }
  loadFile()[col][id] = data; await saveFile(); return data;
}
export async function dbDelete(col: Collection, id: string): Promise<void> {
  assertCol(col);
  if (databaseUrl) { const p = await getPool(); await p.query("DELETE FROM ruphl_records WHERE collection=$1 AND id=$2", [col, id]); return; }
  delete loadFile()[col][id]; await saveFile();
}
export const usingPostgres = () => Boolean(databaseUrl);

// ---- API Key specific queries ----
export async function dbFindApiKeyByHash(keyHash: string): Promise<Rec | null> {
  const all = await dbAll("api_keys");
  return all.find((k: any) => k.keyHash === keyHash) ?? null;
}

export async function dbGetApiKeysForSeller(sellerId: string): Promise<Rec[]> {
  const all = await dbAll("api_keys");
  return all.filter((k: any) => k.sellerId === sellerId).sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function dbGetWebhookEndpointsForSeller(sellerId: string): Promise<Rec[]> {
  const all = await dbAll("webhook_endpoints");
  return all.filter((w: any) => w.sellerId === sellerId).sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
