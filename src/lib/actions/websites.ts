"use server";

import { and, asc, desc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { websiteTags, websiteVisits, websites } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { hostnameOf, validateUrl } from "@/lib/url";
import { getSettings } from "@/lib/settings";
import { getWebsiteById, pruneHistory } from "@/lib/queries";
import { parseTags, websiteSchema } from "@/lib/validation";
import { fail, fieldErrorsOf, ok, type ActionResult } from "@/lib/action-result";

const ICON_MAX_BYTES = 256 * 1024;
const IMAGE_DATA_URL = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/;

/** Accepts an uploaded image data URL or a short text glyph; anything else is dropped. */
function sanitizeIcon(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("data:")) {
    if (!IMAGE_DATA_URL.test(trimmed)) return null;
    if (trimmed.length > ICON_MAX_BYTES * 1.4) return null;
    return trimmed;
  }

  // Short glyph / emoji label.
  if (trimmed.length > 8 || /[\n\r<>]/.test(trimmed)) return null;
  return trimmed;
}

function resolveCategory(value: string | null | undefined): string | null {
  return value && /^[0-9a-f-]{36}$/i.test(value) ? value : null;
}

async function assertCategoryExists(categoryId: string | null): Promise<string | null> {
  if (!categoryId) return null;
  const { listCategories } = await import("@/lib/queries");
  const all = await listCategories({ includeInactive: true });
  return all.some((c) => c.id === categoryId) ? null : "That category no longer exists.";
}

export type WebsitePayload = {
  id?: string;
  name: string;
  url: string;
  description?: string | null;
  categoryId?: string | null;
  customLabel?: string | null;
  tags?: string | string[] | null;
  isFavorite?: boolean;
  isActive?: boolean;
  sortOrder?: number;
  icon?: string | null;
};

async function normalise(payload: unknown, partial: boolean) {
  if (partial && typeof payload === "object" && payload !== null) {
    // PATCH-style updates: fill in the existing record, then validate the whole.
    const candidate = payload as WebsitePayload;
    if (!candidate.id) return { ok: false, error: "Missing website id." } as const;
    const existing = await getWebsiteById(candidate.id);
    if (!existing) return { ok: false, error: "That website no longer exists." } as const;

    const merged = {
      name: candidate.name ?? existing.name,
      url: candidate.url ?? existing.url,
      description: candidate.description ?? existing.description ?? "",
      categoryId: candidate.categoryId === undefined ? (existing.categoryId ?? "") : candidate.categoryId,
      customLabel: candidate.customLabel ?? existing.customLabel ?? "",
      tags: candidate.tags ?? existing.tags.join(", "),
      isFavorite: candidate.isFavorite ?? existing.isFavorite,
      isActive: candidate.isActive ?? existing.isActive,
      sortOrder: candidate.sortOrder ?? existing.sortOrder,
    };
    return await validate(merged, existing.id);
  }

  return await validate(payload, undefined);
}

async function validate(payload: unknown, existingId: string | undefined) {
  const parsed = websiteSchema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsOf(parsed.error) } as const;
  }

  const data = parsed.data;
  const urlCheck = validateUrl(data.url);
  if (!urlCheck.ok) return { ok: false, error: urlCheck.error } as const;

  const categoryId = resolveCategory(data.categoryId);
  const categoryError = await assertCategoryExists(categoryId);
  if (categoryError) return { ok: false, error: categoryError } as const;

  const db = await getDb();
  const duplicate = await db
    .select({ id: websites.id, name: websites.name, url: websites.url })
    .from(websites)
    .where(eq(websites.url, urlCheck.value))
    .limit(2);

  const clash = duplicate.find((row) => row.id !== existingId);
  if (clash) {
    return {
      ok: false,
      error: `A shortcut for ${hostnameOf(clash.url)} already exists ("${clash.name}"). Edit that one instead.`,
    } as const;
  }

  return {
    ok: true,
    value: {
      name: data.name,
      url: urlCheck.value,
      description: data.description?.trim() || null,
      categoryId,
      customLabel: data.customLabel?.trim() || null,
      tags: parseTags(data.tags),
      isFavorite: data.isFavorite,
      isActive: data.isActive,
      sortOrder: data.sortOrder,
      urlWarning: urlCheck.warning,
    },
  } as const;
}

// ---------------------------------------------------------------------------
// Create / update / delete (§5)
// ---------------------------------------------------------------------------

export async function createWebsiteAction(payload: unknown, icon?: unknown): Promise<ActionResult> {
  await requireUser();

  const result = await normalise(payload, false);
  if (!result.ok) return fail(result.error, result.fieldErrors);

  const db = await getDb();
  const [created] = await db
    .insert(websites)
    .values({
      name: result.value.name,
      url: result.value.url,
      description: result.value.description,
      categoryId: result.value.categoryId,
      customLabel: result.value.customLabel,
      isFavorite: result.value.isFavorite,
      isActive: result.value.isActive,
      sortOrder: result.value.sortOrder,
      icon: sanitizeIcon(icon),
    })
    .returning({ id: websites.id });

  if (result.value.tags.length > 0) {
    await db.insert(websiteTags).values(
      result.value.tags.map((tagName) => ({ websiteId: created.id, tagName })),
    );
  }

  await logAudit("website.create", "website", created.id, { name: result.value.name });
  revalidatePath("/", "layout");

  const warning = result.value.urlWarning ? ` ${result.value.urlWarning}` : "";
  return ok(`"${result.value.name}" added to the directory.${warning}`);
}

export async function updateWebsiteAction(payload: unknown, icon?: unknown): Promise<ActionResult> {
  await requireUser();

  const result = await normalise(payload, true);
  if (!result.ok) return fail(result.error, result.fieldErrors);

  const id = (payload as WebsitePayload).id!;
  const db = await getDb();

  await db
    .update(websites)
    .set({
      name: result.value.name,
      url: result.value.url,
      description: result.value.description,
      categoryId: result.value.categoryId,
      customLabel: result.value.customLabel,
      isFavorite: result.value.isFavorite,
      isActive: result.value.isActive,
      sortOrder: result.value.sortOrder,
      icon: sanitizeIcon(icon),
    })
    .where(eq(websites.id, id));

  await db.delete(websiteTags).where(eq(websiteTags.websiteId, id));
  if (result.value.tags.length > 0) {
    await db.insert(websiteTags).values(
      result.value.tags.map((tagName) => ({ websiteId: id, tagName })),
    );
  }

  await logAudit("website.update", "website", id, { name: result.value.name });
  revalidatePath("/", "layout");

  const warning = result.value.urlWarning ? ` ${result.value.urlWarning}` : "";
  return ok(`"${result.value.name}" updated.${warning}`);
}

export async function deleteWebsiteAction(id: string): Promise<ActionResult> {
  await requireUser();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail("Invalid website.");

  const existing = await getWebsiteById(id);
  if (!existing) return fail("That website no longer exists.");

  const db = await getDb();
  await db.delete(websites).where(eq(websites.id, id));

  await logAudit("website.delete", "website", id, { name: existing.name });
  revalidatePath("/", "layout");
  return ok(`"${existing.name}" removed. The external website itself is unaffected.`);
}

export async function toggleFavoriteAction(id: string): Promise<ActionResult> {
  await requireUser();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail("Invalid website.");

  const db = await getDb();
  const [row] = await db
    .update(websites)
    .set({ isFavorite: sql`not ${websites.isFavorite}` })
    .where(eq(websites.id, id))
    .returning({ name: websites.name, isFavorite: websites.isFavorite });

  if (!row) return fail("That website no longer exists.");

  await logAudit("website.favorite", "website", id, { isFavorite: row.isFavorite });
  revalidatePath("/", "layout");
  return ok(row.isFavorite ? `"${row.name}" added to favourites.` : `"${row.name}" removed from favourites.`);
}

export async function toggleActiveAction(id: string): Promise<ActionResult> {
  await requireUser();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail("Invalid website.");

  const db = await getDb();
  const [row] = await db
    .update(websites)
    .set({ isActive: sql`not ${websites.isActive}` })
    .where(eq(websites.id, id))
    .returning({ name: websites.name, isActive: websites.isActive });

  if (!row) return fail("That website no longer exists.");

  await logAudit("website.toggle_active", "website", id, { isActive: row.isActive });
  revalidatePath("/", "layout");
  return ok(row.isActive ? `"${row.name}" is visible again.` : `"${row.name}" hidden from the dashboard.`);
}

// ---------------------------------------------------------------------------
// Ordering (§7.3 custom order)
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Opening history (§9)
// ---------------------------------------------------------------------------

/**
 * Records that a shortcut was opened *through the dashboard*. The hub cannot
 * observe the external tab, so this is a click counter, not browsing history.
 */
export async function recordVisitAction(id: string): Promise<ActionResult> {
  const user = await requireUser();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail("Invalid website.");

  const db = await getDb();
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx.insert(websiteVisits).values({ websiteId: id, openedAt: now });
    await tx
      .update(websites)
      .set({
        openCount: sql`${websites.openCount} + 1`,
        lastOpenedAt: now,
      })
      .where(eq(websites.id, id));
  });

  const settings = await getSettings();
  await pruneHistory(settings.historyRetentionDays, settings.historyMaxRecords).catch(() => undefined);
  void user;

  // Refresh the dashboard sections without a full page reload.
  revalidatePath("/dashboard");
  revalidatePath("/recent");
  return ok();
}

export async function clearHistoryAction(): Promise<ActionResult> {
  await requireUser();
  const db = await getDb();
  await db.delete(websiteVisits);
  await db.update(websites).set({ openCount: 0, lastOpenedAt: null });
  await logAudit("history.clear", "website_visit", null);
  revalidatePath("/", "layout");
  return ok("Opening history cleared.");
}

export async function removeHistoryForWebsiteAction(id: string): Promise<ActionResult> {
  await requireUser();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail("Invalid website.");

  const db = await getDb();
  await db.transaction(async (tx) => {
    await tx.delete(websiteVisits).where(eq(websiteVisits.websiteId, id));
    await tx.update(websites).set({ openCount: 0, lastOpenedAt: null }).where(eq(websites.id, id));
  });

  await logAudit("history.clear", "website", id);
  revalidatePath("/recent");
  return ok("Removed from history.");
}

