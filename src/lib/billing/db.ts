import { Pool, type PoolClient } from "pg";
import { attachDatabasePool } from "@vercel/functions";
import { BillingError } from "./errors";

let pool: Pool | undefined;

export function getBillingPool(): Pool {
  if (!process.env.DATABASE_URL) {
    throw new BillingError("DATABASE_UNAVAILABLE", "Usage and billing storage is not configured.");
  }
  if (pool) return pool;
  const max = Number(process.env.DATABASE_POOL_MAX ?? 5);
  if (!Number.isSafeInteger(max) || max < 1) {
    throw new BillingError("DATABASE_UNAVAILABLE", "Usage and billing storage is not configured.");
  }
  const hosted = process.env.VERCEL === "1";
  const target = process.env.VERCEL_ENV;
  pool = new Pool({
    connectionString: process.env.DATABASE_URL, max,
    connectionTimeoutMillis: 5000, idleTimeoutMillis: hosted ? 5000 : 30000,
    statement_timeout: 10000,
    onConnect: hosted && (target === "production" || target === "preview") ? async client => {
      const { rows: [binding] } = await client.query("SELECT target FROM deployment_target WHERE singleton");
      if (binding?.target !== target) {
        throw new BillingError("DATABASE_UNAVAILABLE", "The database belongs to another deployment environment.");
      }
    } : undefined,
  });
  pool.on("error", (error: Error & { code?: string }) => console.error("DATABASE_IDLE_CLIENT_ERROR", error.code ?? error.name));
  if (hosted) attachDatabasePool(pool);
  return pool;
}

export async function transaction<T>(run: (db: PoolClient) => Promise<T>): Promise<T> {
  const db = await getBillingPool().connect();
  try {
    await db.query("BEGIN");
    const result = await run(db);
    await db.query("COMMIT");
    return result;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}

export async function lockOwner(db: PoolClient, ownerId: string) {
  await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [ownerId]);
}
