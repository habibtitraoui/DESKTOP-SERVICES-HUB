import { PGlite } from "@electric-sql/pglite";
import { drizzle as nodePostgresDrizzle } from "drizzle-orm/node-postgres";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as pgliteDrizzle } from "drizzle-orm/pglite";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import * as schema from "./schema";
import { existsSync } from "node:fs";
import path from "node:path";

/**
 * A single Drizzle instance whose driver is chosen from DATABASE_URL:
 *
 *   DATABASE_URL="postgresql://user:pass@host:5432/db"  -> node-postgres
 *   anything else (unset, or a local path)              -> PGlite (in-process
 *                                                          PostgreSQL, zero setup)
 *
 * Both use the exact same `pg-core` schema, so development and production run
 * identical SQL.
 */
export type Db = PgDatabase<any, typeof schema>;

type DbMode = "postgres" | "pglite";

export function resolveDbMode(url = process.env.DATABASE_URL): DbMode {
  return url && /^postgres(ql)?:\/\//i.test(url) ? "postgres" : "pglite";
}

const globalForDb = globalThis as unknown as {
  __dshDbPromise?: Promise<Db>;
  __dshPglite?: PGlite;
};

function migrationsFolder(): string | null {
  // Works both from the project root and from a bundled server context.
  const candidates = [
    path.join(process.cwd(), "drizzle"),
    path.join(process.cwd(), ".next", "server", "drizzle"),
  ];
  return candidates.find((c) => existsSync(c)) ?? null;
}

async function createDb(): Promise<Db> {
  if (resolveDbMode() === "postgres") {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number.parseInt(process.env.PGPOOL_MAX ?? "10", 10) || 10,
      ssl: process.env.PGSSL === "true" ? { rejectUnauthorized: false } : undefined,
    });
    const db = nodePostgresDrizzle(pool, { schema });
    // Production migrations are applied explicitly with `npm run db:migrate`,
    // never implicitly on boot.
    return db as unknown as Db;
  }

  const client = globalForDb.__dshPglite ?? new PGlite(process.env.PGLITE_DATA_DIR ?? ".pglite-data");
  globalForDb.__dshPglite = client;
  await client.waitReady;

  const db = pgliteDrizzle(client, { schema }) as unknown as Db;

  // Local development is zero-config: apply pending migrations automatically.
  const folder = migrationsFolder();
  if (folder) {
    try {
      await migratePglite(db as never, { migrationsFolder: folder });
    } catch (error) {
      console.error("[db] automatic migration failed:", (error as Error).message);
    }
  }

  return db;
}

/** Returns the shared Drizzle instance, creating it on first use. */
export function getDb(): Promise<Db> {
  if (!globalForDb.__dshDbPromise) {
    globalForDb.__dshDbPromise = createDb().catch((error) => {
      // Allow a later retry instead of caching a rejected promise forever.
      globalForDb.__dshDbPromise = undefined;
      throw error;
    });
  }
  return globalForDb.__dshDbPromise;
}
