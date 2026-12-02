import { defineConfig } from "drizzle-kit";

/**
 * `drizzle-kit generate` is fully offline — it only reads the schema and writes
 * SQL migration files into ./drizzle. Those same files are applied to PGlite
 * (local) and to a real PostgreSQL server (production) by `npm run db:migrate`.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    // Only used by `drizzle-kit push` / `studio`, never by `generate`.
    url: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/desktop_services_hub",
  },
  strict: false,
  verbose: true,
});
