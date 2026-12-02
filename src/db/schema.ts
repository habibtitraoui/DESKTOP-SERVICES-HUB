/**
 * Desktop Services Hub — database schema (PostgreSQL).
 *
 * One schema, two ways to run it:
 *   • Local development: PGlite — a real PostgreSQL compiled to WASM that runs
 *     in-process, so there is nothing to install or download.
 *   • Production: a normal PostgreSQL server via node-postgres.
 *
 * Both speak the same wire semantics, so the `pg-core` definitions below are
 * identical in development and production. Table and column names follow the
 * specification (§13).
 */
import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

const tz = { withTimezone: true } as const;

// ---------------------------------------------------------------------------
// Administrator (§3)
// ---------------------------------------------------------------------------

export const adminUsers = pgTable(
  "admin_users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    username: varchar("username", { length: 64 }).notNull(),
    email: varchar("email", { length: 190 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    createdAt: timestamp("created_at", tz).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", tz)
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    lastLoginAt: timestamp("last_login_at", tz),
  },
  (t) => [uniqueIndex("admin_users_username_key").on(t.username), uniqueIndex("admin_users_email_key").on(t.email)],
);

/**
 * Server-side session records. The cookie carries an opaque random token; only
 * its SHA-256 digest is stored, so logout can truly invalidate a session and
 * active sessions can be listed/revoked from Settings.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", tz).notNull(),
    createdAt: timestamp("created_at", tz).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("sessions_token_hash_key").on(t.tokenHash), index("sessions_user_id_idx").on(t.userId), index("sessions_expires_at_idx").on(t.expiresAt)],
);

/** Durable login throttling (§3.2 — "Login attempts should be rate-limited"). */
export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    identifier: varchar("identifier", { length: 190 }).notNull(),
    ip: varchar("ip", { length: 64 }),
    success: boolean("success").notNull().default(false),
    createdAt: timestamp("created_at", tz).notNull().defaultNow(),
  },
  (t) => [index("login_attempts_identifier_created_at_idx").on(t.identifier, t.createdAt)],
);

// ---------------------------------------------------------------------------
// Directory (§5, §6)
// ---------------------------------------------------------------------------

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description"),
    /** Lucide icon name, e.g. "plane". */
    icon: varchar("icon", { length: 64 }),
    /** Hex colour, e.g. "#0d9488". */
    color: varchar("color", { length: 9 }),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", tz).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", tz)
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [uniqueIndex("categories_name_key").on(t.name), index("categories_sort_order_idx").on(t.sortOrder)],
);

export const websites = pgTable(
  "websites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 190 }).notNull(),
    url: text("url").notNull(),
    description: text("description"),
    /** Nullable so "uncategorized" links are supported (§13.2). */
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    /** Optional custom icon — an uploaded image stored as a data URL, or a short glyph. */
    icon: text("icon"),
    customLabel: varchar("custom_label", { length: 60 }),
    isFavorite: boolean("is_favorite").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    /** Denormalised so "most frequently opened" sorting stays cheap. */
    openCount: integer("open_count").notNull().default(0),
    lastOpenedAt: timestamp("last_opened_at", tz),
    createdAt: timestamp("created_at", tz).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", tz)
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("websites_category_id_idx").on(t.categoryId),
    index("websites_is_favorite_idx").on(t.isFavorite),
    index("websites_is_active_idx").on(t.isActive),
    index("websites_open_count_idx").on(t.openCount),
    index("websites_created_at_idx").on(t.createdAt),
  ],
);

export const websiteTags = pgTable(
  "website_tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    websiteId: uuid("website_id")
      .notNull()
      .references(() => websites.id, { onDelete: "cascade" }),
    tagName: varchar("tag_name", { length: 64 }).notNull(),
  },
  (t) => [unique("website_tags_website_id_tag_name_key").on(t.websiteId, t.tagName), index("website_tags_tag_name_idx").on(t.tagName)],
);

export const websiteVisits = pgTable(
  "website_visits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    websiteId: uuid("website_id")
      .notNull()
      .references(() => websites.id, { onDelete: "cascade" }),
    openedAt: timestamp("opened_at", tz).notNull().defaultNow(),
  },
  (t) => [index("website_visits_website_id_opened_at_idx").on(t.websiteId, t.openedAt), index("website_visits_opened_at_idx").on(t.openedAt)],
);

// ---------------------------------------------------------------------------
// Settings & auditing (§12)
// ---------------------------------------------------------------------------

export const adminSettings = pgTable(
  "admin_settings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    settingKey: varchar("setting_key", { length: 64 }).notNull(),
    settingValue: text("setting_value").notNull(),
    updatedAt: timestamp("updated_at", tz)
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [uniqueIndex("admin_settings_setting_key_key").on(t.settingKey)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    action: varchar("action", { length: 64 }).notNull(),
    entityType: varchar("entity_type", { length: 64 }),
    entityId: uuid("entity_id"),
    details: text("details"),
    createdAt: timestamp("created_at", tz).notNull().defaultNow(),
  },
  (t) => [index("audit_logs_created_at_idx").on(t.createdAt)],
);

// ---------------------------------------------------------------------------
// Relations
// ---------------------------------------------------------------------------

export const adminUsersRelations = relations(adminUsers, ({ many }) => ({
  sessions: many(sessions),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(adminUsers, { fields: [sessions.userId], references: [adminUsers.id] }),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  websites: many(websites),
}));

export const websitesRelations = relations(websites, ({ one, many }) => ({
  category: one(categories, { fields: [websites.categoryId], references: [categories.id] }),
  tags: many(websiteTags),
  visits: many(websiteVisits),
}));

export const websiteTagsRelations = relations(websiteTags, ({ one }) => ({
  website: one(websites, { fields: [websiteTags.websiteId], references: [websites.id] }),
}));

export const websiteVisitsRelations = relations(websiteVisits, ({ one }) => ({
  website: one(websites, { fields: [websiteVisits.websiteId], references: [websites.id] }),
}));

export type AdminUser = typeof adminUsers.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Website = typeof websites.$inferSelect;
export type WebsiteTag = typeof websiteTags.$inferSelect;
export type WebsiteVisit = typeof websiteVisits.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
