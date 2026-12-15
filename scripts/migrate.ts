import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { Client } from "pg";
import type { DeploymentTarget } from "./vercel-environment";

const directory = new URL("../src/lib/billing/migrations/", import.meta.url);
class MigrationError extends Error {}

async function options() {
  const flags = process.argv.slice(2);
  const check = flags.includes("--check");
  const vercel = flags.includes("--vercel");
  const targets = flags.filter(flag => flag.startsWith("--target="));
  const target = targets[0]?.slice("--target=".length);
  if (targets.length > 1 || (target && target !== "production" && target !== "preview") ||
    (targets.length && !target) || (vercel && (!check || targets.length)) ||
    flags.some(flag => flag !== "--check" && flag !== "--vercel" && !flag.startsWith("--target="))) {
    throw new MigrationError("Use --check and --target=production or --target=preview. Use --check --vercel for the Vercel build.");
  }
  if (!vercel) return { check, target: target as DeploymentTarget | undefined };
  try {
    const { verifyVercelEnvironment } = await import("./vercel-environment");
    return { check, target: verifyVercelEnvironment() };
  } catch (error) {
    throw new MigrationError(error instanceof Error ? error.message : "Invalid Vercel environment.");
  }
}

async function main() {
  const { check, target } = await options();
  const connectionString = check ? process.env.DATABASE_URL : process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;
  if (!connectionString) throw new MigrationError("Set DATABASE_URL to the intended runtime database.");
  const names = (await readdir(directory)).filter(name => name.endsWith(".sql")).sort();
  const migrations = await Promise.all(names.map(async name => {
    const sql = await readFile(new URL(name, directory), "utf8");
    // Keep the file and its recorded hash intact while the runner owns the transaction.
    const body = /^\s*BEGIN;\s*([\s\S]*?)\s*COMMIT;\s*$/i.exec(sql)?.[1] ?? sql;
    if (/^\s*(?:BEGIN|COMMIT|ROLLBACK|START TRANSACTION)\s*;/im.test(body)) {
      throw new MigrationError(`Unexpected transaction statement in ${name}.`);
    }
    return { name, body, hash: createHash("sha256").update(sql).digest("hex") };
  }));
  const db = new Client({ connectionString, connectionTimeoutMillis: 5000 });
  await db.connect();
  try {
    await db.query(check ? "BEGIN READ ONLY" : "BEGIN");
    await db.query(check ? "SET LOCAL statement_timeout = '15s'" : "SET LOCAL statement_timeout = '60s'");
    if (!check) await db.query("SELECT pg_advisory_xact_lock(hashtextextended('schema-migrations',0))");
    const { rows: [tables] } = await db.query("SELECT to_regclass('schema_migrations') AS ledger, to_regclass('deployment_target') AS binding");
    if (check && !tables.ledger) throw new MigrationError("Missing schema_migrations. Apply migrations to the intended database before building.");
    const bound = tables.binding ? (await db.query("SELECT target FROM deployment_target WHERE singleton")).rows[0]?.target : undefined;
    if (bound && bound !== target) throw new MigrationError(`This database is bound to ${bound}. Select the database for the requested environment.`);
    if (!tables.ledger) {
      await db.query("CREATE TABLE schema_migrations(name text PRIMARY KEY,hash text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())");
    }
    const applied = new Map<string, string>((await db.query("SELECT name, hash FROM schema_migrations")).rows.map(({ name, hash }) => [name, hash]));
    const pending = migrations.filter(({ name, hash }) => {
      const previous = applied.get(name);
      if (previous && previous !== hash) throw new MigrationError(`Applied migration has changed: ${name}.`);
      return !previous;
    });
    if (check && pending.length) throw new MigrationError(`Missing migrations: ${pending.map(({ name }) => name).join(", ")}.`);
    if (!check && process.env.VERCEL === "1" && pending.length) {
      if (process.env.VERCEL_GIT_COMMIT_REF !== "codex/vercel-release" ||
          !target || target !== process.env.VERCEL_ENV || target !== bound ||
          applied.size !== 9 || pending.length !== 1 ||
          pending[0].name !== "010_extension_grants.sql" ||
          pending[0].hash !== "bfebf7f4c107ba8612d51e32508c2dd66788bd0e5fa0f0f8b5b82abc92d5cec4") {
        throw new MigrationError("Unexpected release target or migration set.");
      }
      const existing = await db.query("SELECT to_regclass('extension_grants') AS grants, to_regclass('extension_codes') AS codes");
      if (existing.rows[0].grants || existing.rows[0].codes) throw new MigrationError("Unexpected existing extension tables.");
      // The ledger is the sole existing table affected by this additive release.
      await db.query("CREATE TABLE schema_migrations_before_010 AS TABLE schema_migrations");
      const backup = await db.query("SELECT count(*)::int AS n FROM schema_migrations_before_010");
      if (backup.rows[0].n !== 9) throw new MigrationError("Ledger backup failed.");
      await db.query("SAVEPOINT trial_010");
      await db.query(pending[0].body);
      await db.query("ROLLBACK TO SAVEPOINT trial_010");
      console.log("Verified 010 ledger backup and rollback in", target);
    }
    for (const { name, body, hash } of pending) {
      await db.query(body);
      await db.query("INSERT INTO schema_migrations(name,hash) VALUES($1,$2)", [name, hash]);
    }
    if (target) {
      if (check && bound !== target) throw new MigrationError(`Bind the database with pnpm db:migrate --target=${target} before building.`);
      const environment = target === "production" ? "live" : "test";
      const { rows: [orders] } = await db.query("SELECT EXISTS(SELECT 1 FROM billing_orders WHERE environment <> $1) AS wrong_environment", [environment]);
      if (orders.wrong_environment) throw new MigrationError(`Billing orders from another environment exist in the ${target} database.`);
      if (!bound) await db.query("INSERT INTO deployment_target (target) VALUES ($1)", [target]);
    }
    await db.query("COMMIT");
    for (const { name } of pending) console.log(`Applied ${name}`);
    if (check) console.log(`Migration check passed${target ? ` for ${target}` : ""}.`);
    else if (target && !bound) console.log(`Database bound to ${target}.`);
  } catch (error) {
    await db.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await db.end();
  }
}

main().catch((error: unknown) => {
  if (error instanceof MigrationError) console.error(error.message);
  else {
    const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
    console.error("Migration command failed. Check database connectivity and schema permissions.", typeof code === "string" ? code : "");
  }
  process.exitCode = 1;
});
