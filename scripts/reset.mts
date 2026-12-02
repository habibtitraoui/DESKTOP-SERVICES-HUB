/**
 * Drops every table so `db:setup` can rebuild from scratch.
 *
 *   npm run db:reset
 *
 * Local (PGlite): removes the data directory.
 * PostgreSQL:      drops and recreates the public schema.
 */
import { rmSync, existsSync } from "node:fs";

try {
  process.loadEnvFile(".env");
} catch {
  /* no .env */
}

const PG_URL = process.env.DATABASE_URL;
const IS_POSTGRES = !!PG_URL && /^postgres(ql)?:\/\//i.test(PG_URL);

async function main() {
  if (IS_POSTGRES) {
    const { Pool } = await import("pg");
    const pool = new Pool({
      connectionString: PG_URL,
      ssl: process.env.PGSSL === "true" ? { rejectUnauthorized: false } : undefined,
    });
    console.log("Dropping public schema on PostgreSQL …");
    await pool.query("DROP SCHEMA IF EXISTS public CASCADE;");
    await pool.query("CREATE SCHEMA public;");
    await pool.end();
    console.log("✓ Schema dropped.");
    return;
  }

  const dataDir = process.env.PGLITE_DATA_DIR ?? ".pglite-data";
  if (existsSync(dataDir)) {
    console.log(`Removing local PostgreSQL data directory (${dataDir}) …`);
    rmSync(dataDir, { recursive: true, force: true });
    console.log("✓ Local data removed.");
  } else {
    console.log("Nothing to remove — no local data directory found.");
  }
}

main().catch((error) => {
  console.error("Reset failed:", error);
  process.exit(1);
});
