// Applies db/migrations/*.sql in filename order against DATABASE_URL,
// tracking applied files in schema_migrations. Safe to re-run.
// Usage: DATABASE_URL=postgres://... npm run db:migrate
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "db", "migrations");
if (!process.env.DATABASE_URL) {
  console.log("[migrate] DATABASE_URL is not set — skipping. Set it (Neon/Supabase/Vercel Postgres) to apply relational migrations.");
  process.exit(0);
}
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSLMODE === "disable" ? false : { rejectUnauthorized: false } });
try {
  await pool.query("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())");
  const applied = new Set((await pool.query("SELECT name FROM schema_migrations")).rows.map(r => r.name));
  const files = fs.readdirSync(dir).filter(f => f.endsWith(".sql")).sort();
  for (const f of files) {
    if (applied.has(f)) { console.log("[migrate] skip", f); continue; }
    const sql = fs.readFileSync(path.join(dir, f), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations(name) VALUES($1)", [f]);
      await client.query("COMMIT");
      console.log("[migrate] applied", f);
    } catch (e) { await client.query("ROLLBACK"); throw e; } finally { client.release(); }
  }
  console.log("[migrate] done");
} finally { await pool.end(); }
