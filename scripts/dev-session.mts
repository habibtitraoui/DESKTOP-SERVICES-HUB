/**
 * Development helper: mints a valid session token for the seeded administrator
 * and prints it, so protected routes can be exercised with curl.
 *
 *   npx tsx scripts/dev-session.mts
 *   curl -b "dsh_session=<token>" http://localhost:3000/dashboard
 *
 * Not used by the application itself.
 */
import { createHash, randomBytes } from "node:crypto";

try {
  process.loadEnvFile(".env");
} catch {
  /* no .env */
}

const { getDb } = await import("../src/db/index.ts");
const { adminUsers, sessions } = await import("../src/db/schema.ts");

const db = await getDb();
const [user] = await db.select().from(adminUsers).limit(1);

if (!user) {
  console.error("No administrator account found. Run `npm run db:seed` first.");
  process.exit(1);
}

const token = randomBytes(32).toString("base64url");
const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000);

await db.insert(sessions).values({
  userId: user.id,
  tokenHash: createHash("sha256").update(token, "utf8").digest("hex"),
  userAgent: "dev-session-script",
  expiresAt,
});

console.log(token);
process.exit(0);
