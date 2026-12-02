import "server-only";
import { asc, desc, eq, lt, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  auditLogs,
  categories,
  websiteTags,
  websiteVisits,
  websites,
} from "@/db/schema";

// ---------------------------------------------------------------------------
// Serializable DTOs — plain objects only, safe to hand to client components.
// ---------------------------------------------------------------------------

export type CategoryRef = {
  id: string;
  name: string;
  color: string | null;
  icon: string | null;
};

export type CategoryDto = {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  websiteCount: number;
};

export type WebsiteDto = {
  id: string;
  name: string;
  url: string;
  description: string | null;
  categoryId: string | null;
  icon: string | null;
  customLabel: string | null;
  isFavorite: boolean;
  isActive: boolean;
  sortOrder: number;
  openCount: number;
  lastOpenedAt: string | null;
  createdAt: string;
  updatedAt: string;
  tags: string[];
  category: CategoryRef | null;
};

export type RecentVisitDto = {
  websiteId: string;
  name: string;
  url: string;
  icon: string | null;
  openCount: number;
  openedAt: string;
  category: CategoryRef | null;
};

export type StatsDto = {
  totalWebsites: number;
  activeWebsites: number;
  totalCategories: number;
  activeCategories: number;
  favoriteCount: number;
  recentlyAdded: number;
  totalOpens: number;
};

export type AuditLogDto = {
  id: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  details: string | null;
  createdAt: string;
};

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function toCategoryRef(row: {
  id: string;
  name: string;
  color: string | null;
  icon: string | null;
}): CategoryRef {
  return { id: row.id, name: row.name, color: row.color, icon: row.icon };
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export async function listCategories(options?: {
  includeInactive?: boolean;
}): Promise<CategoryDto[]> {
  const db = await getDb();
  const rows = await db
    .select({
      id: categories.id,
      name: categories.name,
      description: categories.description,
      icon: categories.icon,
      color: categories.color,
      sortOrder: categories.sortOrder,
      isActive: categories.isActive,
      createdAt: categories.createdAt,
      updatedAt: categories.updatedAt,
      websiteCount: sql<number>`count(${websites.id})::int`,
    })
    .from(categories)
    .leftJoin(websites, eq(websites.categoryId, categories.id))
    .where(options?.includeInactive ? undefined : eq(categories.isActive, true))
    .groupBy(categories.id)
    .orderBy(asc(categories.sortOrder), asc(categories.name));

  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function getCategoryById(id: string): Promise<CategoryDto | null> {
  const all = await listCategories({ includeInactive: true });
  return all.find((c) => c.id === id) ?? null;
}

// ---------------------------------------------------------------------------
// Websites
// ---------------------------------------------------------------------------

export async function listWebsites(options?: {
  includeInactive?: boolean;
}): Promise<WebsiteDto[]> {
  const db = await getDb();
  const rows = await db
    .select({
      website: websites,
      category: {
        id: categories.id,
        name: categories.name,
        color: categories.color,
        icon: categories.icon,
      },
    })
    .from(websites)
    .leftJoin(categories, eq(websites.categoryId, categories.id))
    .where(options?.includeInactive ? undefined : eq(websites.isActive, true))
    .orderBy(asc(websites.sortOrder), asc(websites.name));

  const ids = rows.map((r) => r.website.id);
  const tagRows = ids.length
    ? await db
        .select({ websiteId: websiteTags.websiteId, tagName: websiteTags.tagName })
        .from(websiteTags)
        .orderBy(asc(websiteTags.tagName))
    : [];

  const tagsByWebsite = new Map<string, string[]>();
  for (const tag of tagRows) {
    const list = tagsByWebsite.get(tag.websiteId) ?? [];
    list.push(tag.tagName);
    tagsByWebsite.set(tag.websiteId, list);
  }

  return rows.map(({ website, category }) => ({
    id: website.id,
    name: website.name,
    url: website.url,
    description: website.description,
    categoryId: website.categoryId,
    icon: website.icon,
    customLabel: website.customLabel,
    isFavorite: website.isFavorite,
    isActive: website.isActive,
    sortOrder: website.sortOrder,
    openCount: website.openCount,
    lastOpenedAt: website.lastOpenedAt ? website.lastOpenedAt.toISOString() : null,
    createdAt: website.createdAt.toISOString(),
    updatedAt: website.updatedAt.toISOString(),
    tags: tagsByWebsite.get(website.id) ?? [],
    category: category?.id ? toCategoryRef(category) : null,
  }));
}

export async function getWebsiteById(id: string): Promise<WebsiteDto | null> {
  const all = await listWebsites({ includeInactive: true });
  return all.find((w) => w.id === id) ?? null;
}

export async function getFavorites(): Promise<WebsiteDto[]> {
  const all = await listWebsites();
  return all.filter((w) => w.isFavorite);
}

export async function getRecentlyAdded(limit = 8): Promise<WebsiteDto[]> {
  const all = await listWebsites();
  return [...all]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

export async function getMostOpened(limit = 6): Promise<WebsiteDto[]> {
  const all = await listWebsites();
  return [...all]
    .filter((w) => w.openCount > 0)
    .sort((a, b) => b.openCount - a.openCount)
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// Opening history (§9)
// ---------------------------------------------------------------------------

/**
 * Most recently opened shortcuts, one row per website. The hub can only record
 * clicks on its own cards — it cannot see what happens in the external tab —
 * so this is "links opened through the dashboard", not verified browsing.
 */
export async function listRecentVisits(limit = 8): Promise<RecentVisitDto[]> {
  const db = await getDb();
  const rows = await db
    .select({
      openedAt: websiteVisits.openedAt,
      websiteId: websites.id,
      name: websites.name,
      url: websites.url,
      icon: websites.icon,
      openCount: websites.openCount,
      categoryId: categories.id,
      categoryName: categories.name,
      categoryColor: categories.color,
      categoryIcon: categories.icon,
    })
    .from(websiteVisits)
    .innerJoin(websites, eq(websiteVisits.websiteId, websites.id))
    .leftJoin(categories, eq(websites.categoryId, categories.id))
    .orderBy(desc(websiteVisits.openedAt))
    .limit(400);

  const seen = new Set<string>();
  const result: RecentVisitDto[] = [];

  for (const row of rows) {
    if (seen.has(row.websiteId)) continue;
    seen.add(row.websiteId);
    result.push({
      websiteId: row.websiteId,
      name: row.name,
      url: row.url,
      icon: row.icon,
      openCount: row.openCount,
      openedAt: row.openedAt.toISOString(),
      category: row.categoryId
        ? {
            id: row.categoryId,
            name: row.categoryName ?? "Uncategorised",
            color: row.categoryColor,
            icon: row.categoryIcon,
          }
        : null,
    });
    if (result.length >= limit) break;
  }

  return result;
}

export async function countVisits(): Promise<number> {
  const db = await getDb();
  const [row] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(websiteVisits);
  return row?.value ?? 0;
}

// ---------------------------------------------------------------------------
// Statistics (§4.3) — informational counters, not analytics.
// ---------------------------------------------------------------------------

export async function getStats(): Promise<StatsDto> {
  const db = await getDb();
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [row] = await db
    .select({
      totalWebsites: sql<number>`count(*)::int`,
      activeWebsites: sql<number>`count(*) filter (where ${websites.isActive})::int`,
      favoriteCount: sql<number>`count(*) filter (where ${websites.isFavorite})::int`,
      recentlyAdded: sql<number>`count(*) filter (where ${websites.createdAt} >= ${weekAgo})::int`,
    })
    .from(websites);

  const [catRow] = await db
    .select({
      totalCategories: sql<number>`count(*)::int`,
      activeCategories: sql<number>`count(*) filter (where ${categories.isActive})::int`,
    })
    .from(categories);

  const opens = await countVisits();

  return {
    totalWebsites: row?.totalWebsites ?? 0,
    activeWebsites: row?.activeWebsites ?? 0,
    totalCategories: catRow?.totalCategories ?? 0,
    activeCategories: catRow?.activeCategories ?? 0,
    favoriteCount: row?.favoriteCount ?? 0,
    recentlyAdded: row?.recentlyAdded ?? 0,
    totalOpens: opens,
  };
}

// ---------------------------------------------------------------------------
// Admin & audit
// ---------------------------------------------------------------------------

export async function listAuditLogs(limit = 30): Promise<AuditLogDto[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    details: row.details,
    createdAt: row.createdAt.toISOString(),
  }));
}

/** Enforces the "recently opened history" retention settings. */
export async function pruneHistory(retentionDays: number, maxRecords: number): Promise<void> {
  if (retentionDays <= 0 && maxRecords <= 0) return;
  const db = await getDb();

  if (retentionDays > 0) {
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    await db.delete(websiteVisits).where(lt(websiteVisits.openedAt, cutoff));
  }

  if (maxRecords > 0) {
    const total = await countVisits();
    if (total > maxRecords) {
      const cutoff = await db
        .select({ openedAt: websiteVisits.openedAt })
        .from(websiteVisits)
        .orderBy(desc(websiteVisits.openedAt))
        .limit(1)
        .offset(maxRecords - 1);
      const boundary = cutoff[0]?.openedAt;
      if (boundary) {
        await db.delete(websiteVisits).where(lte(websiteVisits.openedAt, boundary));
      }
    }
  }
}
