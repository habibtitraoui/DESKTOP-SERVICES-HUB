/**
 * Seeds the administrator account and an illustrative demo directory.
 *
 *   npm run db:seed
 *
 * Everything is guarded with ON CONFLICT DO NOTHING, so re-running the script
 * never duplicates or overwrites existing data.
 *
 * Configuration (see .env.example):
 *   SEED_ADMIN_USERNAME / SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD
 *   SEED_DEMO_DATA=false   -> creates only the administrator account
 */
import { hash } from "bcryptjs";
import { sql } from "drizzle-orm";

try {
  process.loadEnvFile(".env");
} catch {
  /* no .env */
}

const { getDb } = await import("../src/db/index");
const schema = await import("../src/db/schema");

const db = await getDb();

type Summary = { users: number; categories: number; websites: number; visits: number };

async function summarise(): Promise<Summary> {
  const result = await db.execute(sql`
    select
      (select count(*) from admin_users)::int     as users,
      (select count(*) from categories)::int      as categories,
      (select count(*) from websites)::int        as websites,
      (select count(*) from website_visits)::int  as visits
  `);
  // node-postgres returns a QueryResult, PGlite returns a result object.
  const rows: unknown = (result as { rows?: unknown }).rows ?? result;
  const first = Array.isArray(rows) ? rows[0] : undefined;
  return (first as Summary) ?? { users: 0, categories: 0, websites: 0, visits: 0 };
}

const ADMIN_USERNAME = (process.env.SEED_ADMIN_USERNAME ?? "admin").trim();
const ADMIN_EMAIL = (process.env.SEED_ADMIN_EMAIL ?? "admin@localhost").trim().toLowerCase();
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe123!";
const SEED_DEMO = (process.env.SEED_DEMO_DATA ?? "true").toLowerCase() !== "false";

// ---------------------------------------------------------------------------
// 1. Administrator
// ---------------------------------------------------------------------------

async function seedAdmin() {
  const existing = await db.query.adminUsers.findFirst({
    where: (u, { eq, or }) => or(eq(u.username, ADMIN_USERNAME), eq(u.email, ADMIN_EMAIL)),
  });

  if (existing) {
    console.log(`• Administrator already exists (${existing.username}) — left untouched.`);
    return;
  }

  const passwordHash = await hash(ADMIN_PASSWORD, 12);
  await db.insert(schema.adminUsers).values({
    username: ADMIN_USERNAME,
    email: ADMIN_EMAIL,
    passwordHash: passwordHash,
  });
  console.log(`✓ Administrator created → username "${ADMIN_USERNAME}" / password "${ADMIN_PASSWORD}"`);
  console.log("  ⚠ Change this password from Settings → Account before real use.");
}

// ---------------------------------------------------------------------------
// 2. Demo directory
// ---------------------------------------------------------------------------

type CategorySeed = {
  key: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  sortOrder: number;
};

type WebsiteSeed = {
  name: string;
  url: string;
  category: string;
  description: string;
  tags: string[];
  favorite?: boolean;
};

const CATEGORY_SEEDS: CategorySeed[] = [
  { key: "visa", name: "Visa & Travel", description: "Visa applications, appointment booking and embassy portals.", icon: "plane", color: "#0ea5e9", sortOrder: 1 },
  { key: "gov", name: "Government Services", description: "Government portals and official document services.", icon: "landmark", color: "#6366f1", sortOrder: 2 },
  { key: "registration", name: "Registration", description: "Online registrations, applications and examinations.", icon: "clipboard-list", color: "#8b5cf6", sortOrder: 3 },
  { key: "education", name: "Education", description: "Universities, student services and scholarships.", icon: "graduation-cap", color: "#f59e0b", sortOrder: 4 },
  { key: "appointments", name: "Appointments", description: "Medical, embassy and administrative reservations.", icon: "calendar-check", color: "#ef4444", sortOrder: 5 },
  { key: "banking", name: "Banking & Finance", description: "Banking portals, payments and financial services.", icon: "landmark", color: "#10b981", sortOrder: 6 },
  { key: "other", name: "Other Services", description: "Anything that does not fit another category.", icon: "layout-grid", color: "#64748b", sortOrder: 7 },
];

const WEBSITE_SEEDS: WebsiteSeed[] = [
  { name: "France-Visas", url: "https://france-visas.gouv.fr", category: "visa", description: "Official French visa portal — forms, appointment booking and application tracking.", tags: ["France", "Visa", "Application"], favorite: true },
  { name: "TLScontact", url: "https://visas.tlscontact.com", category: "visa", description: "Visa application centre for France: book, prepare and track appointments.", tags: ["France", "Visa", "Appointment"], favorite: true },
  { name: "VFS Global", url: "https://www.vfsglobal.com", category: "visa", description: "Worldwide visa application centres and appointment scheduling.", tags: ["Visa", "Appointment"] },
  { name: "UK Visas & Immigration", url: "https://www.gov.uk/browse/visas-immigration", category: "visa", description: "UK government guidance, fees and services for visas.", tags: ["UK", "Visa"] },

  { name: "Service-Public.fr", url: "https://www.service-public.fr", category: "gov", description: "French administration portal — procedures, forms and official information.", tags: ["France", "Administration"], favorite: true },
  { name: "Europa", url: "https://europa.eu", category: "gov", description: "Official European Union portal: institutions, policies and citizen services.", tags: ["EU", "Administration"] },
  { name: "Algérie Poste — e-CCP", url: "https://eccp.dz", category: "gov", description: "Online access to Algerian post office current accounts (CCP).", tags: ["Algeria", "Postal"] },

  { name: "Campus France", url: "https://www.campusfrance.org", category: "registration", description: "Studying in France: applications, scholarships and enrolment procedures.", tags: ["France", "Studies", "Scholarship"], favorite: true },
  { name: "ANEM", url: "https://www.anem.dz", category: "registration", description: "Algerian national employment agency — registration and job search.", tags: ["Algeria", "Employment"] },

  { name: "étudiant.gouv.fr", url: "https://www.etudiant.gouv.fr", category: "education", description: "Student life, grants, housing and health cover in France.", tags: ["Student", "Grants"] },
  { name: "MESRS", url: "https://www.mesrs.dz", category: "education", description: "Algerian ministry of higher education and scientific research.", tags: ["Algeria", "University"] },

  { name: "Doctolib", url: "https://www.doctolib.fr", category: "appointments", description: "Book medical appointments with doctors, dentists and specialists.", tags: ["Medical", "Appointment"], favorite: true },
  { name: "France-Visas Appointments", url: "https://france-visas.gouv.fr/en/web/france-visas/prise-de-rendez-vous", category: "appointments", description: "Direct link to the visa appointment booking flow.", tags: ["France", "Visa", "Appointment"] },

  { name: "Banque de France", url: "https://www.banque-france.fr", category: "banking", description: "Central bank: company registrations, filings and reference rates.", tags: ["Banking", "France"] },
  { name: "Revolut", url: "https://www.revolut.com", category: "banking", description: "Online banking, cards and multi-currency accounts.", tags: ["Banking", "Payments"] },

  { name: "GitHub", url: "https://github.com", category: "other", description: "Code hosting, version control and issue tracking.", tags: ["Development"] },
  { name: "Wikipedia", url: "https://en.wikipedia.org", category: "other", description: "Free, collaboratively edited encyclopaedia.", tags: ["Reference"] },
];

async function seedDemoData() {
  if (!SEED_DEMO) {
    console.log("• SEED_DEMO_DATA=false — skipping the demo directory.");
    return;
  }

  const existingCategories = await db.select({ id: schema.categories.id }).from(schema.categories).limit(1);
  if (existingCategories.length > 0) {
    console.log("• Directory already contains data — skipping the demo directory.");
    return;
  }

  const categoryIds = new Map<string, string>();

  for (const seed of CATEGORY_SEEDS) {
    const [row] = await db
      .insert(schema.categories)
      .values({
        name: seed.name,
        description: seed.description,
        icon: seed.icon,
        color: seed.color,
        sortOrder: seed.sortOrder,
      })
      .returning({ id: schema.categories.id });
    categoryIds.set(seed.key, row.id);
  }
  console.log(`✓ ${CATEGORY_SEEDS.length} categories created.`);

  const now = Date.now();
  let index = 0;
  const createdIds: string[] = [];

  for (const seed of WEBSITE_SEEDS) {
    index += 1;
    const [row] = await db
      .insert(schema.websites)
      .values({
        name: seed.name,
        url: seed.url,
        description: seed.description,
        categoryId: categoryIds.get(seed.category) ?? null,
        isFavorite: seed.favorite ?? false,
        sortOrder: index,
        // Stagger creation times so "Recently added" has a meaningful order.
        createdAt: new Date(now - (WEBSITE_SEEDS.length - index) * 3_600_000),
      })
      .returning({ id: schema.websites.id });
    createdIds.push(row.id);

    if (seed.tags.length > 0) {
      await db.insert(schema.websiteTags).values(
        seed.tags.map((tagName) => ({ websiteId: row.id, tagName })),
      );
    }
  }
  console.log(`✓ ${WEBSITE_SEEDS.length} websites created.`);

  // A short, realistic opening history so the dashboard is not empty.
  const history: [number, number, number][] = [
    [0, 2, 5], // [websiteOffset, minutesAgo, opens]
    [1, 26, 3],
    [12, 95, 2],
    [4, 180, 1],
    [8, 1_440, 4],
    [2, 2_900, 2],
    [10, 4_300, 1],
  ];

  for (const [offset, minutesAgo, opens] of history) {
    const websiteId = createdIds[offset];
    if (!websiteId) continue;
    const openedAt = new Date(now - minutesAgo * 60_000);
    await db.insert(schema.websiteVisits).values(
      Array.from({ length: opens }, (_, i) => ({
        websiteId,
        openedAt: new Date(openedAt.getTime() - i * 90_000),
      })),
    );
    await db
      .update(schema.websites)
      .set({ openCount: sql`${schema.websites.openCount} + ${opens}`, lastOpenedAt: openedAt })
      .where(sql`${schema.websites.id} = ${websiteId}`);
  }
  console.log("✓ Opening history created.");
}

// ---------------------------------------------------------------------------
// 3. Run
// ---------------------------------------------------------------------------

await seedAdmin();
await seedDemoData();

console.log("\nDatabase summary:", await summarise());
process.exit(0);
