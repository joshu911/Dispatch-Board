/**
 * SERVER ONLY — the app's connection to PostgreSQL (Aiven).
 *
 * Signs in as `eezy_app`, the limited database user: it can read, add and edit,
 * but cannot delete jobcards or change table structure (see db/schema.sql on Aiven).
 *
 * Needs in .env.local (never in the browser — no NEXT_PUBLIC_ prefix):
 *   APP_DATABASE_URL        postgres://eezy_app:<password>@<host>:<port>/defaultdb?sslmode=require
 *   DATABASE_CA_CERT_PATH   path to Aiven's CA certificate, e.g. ./certs/aiven-ca.pem
 *
 * The secure connection is checked against Aiven's certificate, so nobody can sit in
 * the middle. One shared pool is kept for the whole server (and survives hot reloads in dev).
 */
import fs from "node:fs";
import { Pool, type PoolConfig } from "pg";

export function dbConfig(): PoolConfig {
  const url = process.env.APP_DATABASE_URL;
  const caPath = process.env.DATABASE_CA_CERT_PATH;
  if (!url) throw new Error("APP_DATABASE_URL is missing in .env.local");
  if (!caPath) throw new Error("DATABASE_CA_CERT_PATH is missing in .env.local");
  if (!fs.existsSync(caPath)) throw new Error(`No CA certificate file at ${caPath}`);

  // Read each part separately so passwords with any characters work, and so the
  // "?sslmode=require" in the address can't weaken the certificate check below.
  const parsed = new URL(url);
  return {
    host: parsed.hostname,
    port: Number(parsed.port || 5432),
    database: decodeURIComponent(parsed.pathname.replace(/^\//, "")) || "defaultdb",
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    ssl: { ca: fs.readFileSync(caPath, "utf8"), rejectUnauthorized: true },
  };
}

const globalForDb = globalThis as unknown as { eezyPool?: Pool };

export function db(): Pool {
  if (!globalForDb.eezyPool) {
    globalForDb.eezyPool = new Pool({ ...dbConfig(), max: 10, idleTimeoutMillis: 30_000 });
    // A dropped idle connection must not crash the server; the pool replaces it.
    globalForDb.eezyPool.on("error", (e) => console.error("[db] idle connection error:", e.message));
  }
  return globalForDb.eezyPool;
}
