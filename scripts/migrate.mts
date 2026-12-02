/**
 * Applies every pending SQL migration in ./drizzle.
 *
 *   npm run db:migrate
 *
 * Works against PGlite (default, local) or a real PostgreSQL server when
 * DATABASE_URL points at one. Safe to run repeatedly — applied migrations are
 * tracked in the `__drizzle_migrations` table.
 */
import { existsSync } from "node:fs";
import path from "node:path";

try {
  process.loadEnvFile(".env");
} catch {
  /* no .env — fall back to process env */
}

const PG_URL = process.env.DATABASE_URL;
const IS_POSTGRES = !!PG_URL && /^postgres(ql)?:\/\//i.test(PG_URL);
const MIGRATIONS_FOLDER = path.join(process.cwd(), "drizzle");

function sslConfig() {
  return process.env.PGSSL === "true" ? { rejectUnauthorized: false } : undefined;
}

async function main() {
  if (!existsSync(MIGRATIONS_FOLDER)) {
    console.error(`No migrations folder at ${MIGRATIONS_FOLDER}. Run \`npm run db:generate\` first.`);
    process.exit(1);
  }

  if (IS_POSTGRES) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");

    const pool = new Pool({ connectionString: PG_URL, ssl: sslConfig() });
    const db = drizzle(pool);
    console.log(`Applying migrations to PostgreSQL (${redact(PG_URL!)}) …`);
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
    console.log("✓ PostgreSQL schema is up to date.");
    await pool.end();
    return;
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");

  const dataDir = process.env.PGLITE_DATA_DIR ?? ".pglite-data";
  console.log(`Applying migrations to local PostgreSQL (PGlite, ${dataDir}) …`);
  const client = new PGlite(dataDir);
  await client.waitReady;
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  console.log("✓ Local schema is up to date.");
  await client.close();
}

function redact(url: string): string {
  return url.replace(/\/\/([^:]+):([^@]+)@/, "//$1:••••@");
}

main().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
