"use server";

import { asc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { categories, websites } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getCategoryById, listCategories } from "@/lib/queries";
import { categorySchema } from "@/lib/validation";
import { fail, fieldErrorsOf, ok, type ActionResult } from "@/lib/action-result";

const UUID = /^[0-9a-f-]{36}$/i;

export type CategoryPayload = {
  id?: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  sortOrder?: number;
  isActive?: boolean;
};

function validate(payload: unknown) {
  const parsed = categorySchema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsOf(parsed.error) } as const;
  }
  const d = parsed.data;
  return {
    ok: true,
    value: {
      name: d.name,
      description: d.description?.trim() || null,
      icon: d.icon?.trim() || null,
      color: d.color?.trim() || null,
      sortOrder: d.sortOrder,
      isActive: d.isActive,
    },
  } as const;
}

async function assertNameFree(name: string, exceptId?: string): Promise<string | null> {
  const db = await getDb();
  const rows = await db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(sql`lower(${categories.name}) = ${name.toLowerCase()}`)
    .limit(3);
  const clash = rows.find((r) => r.id !== exceptId);
  return clash ? `A category called "${clash.name}" already exists.` : null;
}

export async function createCategoryAction(payload: unknown): Promise<ActionResult> {
  await requireUser();

  const result = validate(payload);
  if (!result.ok) return fail(result.error, result.fieldErrors);

  const nameClash = await assertNameFree(result.value.name);
  if (nameClash) return fail(nameClash);

  const db = await getDb();
  const [maxRow] = await db
    .select({ value: sql<number>`coalesce(max(${categories.sortOrder}), -1)::int` })
    .from(categories);

  const [created] = await db
    .insert(categories)
    .values({ ...result.value, sortOrder: maxRow ? maxRow.value + 1 : result.value.sortOrder })
    .returning({ id: categories.id });

  await logAudit("category.create", "category", created.id, { name: result.value.name });
  revalidatePath("/", "layout");
  return ok(`Category "${result.value.name}" created.`);
}

export async function updateCategoryAction(payload: unknown): Promise<ActionResult> {
  await requireUser();
  const candidate = payload as CategoryPayload;
  if (!candidate?.id || !UUID.test(candidate.id)) return fail("Invalid category.");

  const existing = await getCategoryById(candidate.id);
  if (!existing) return fail("That category no longer exists.");

  const merged = {
    name: candidate.name ?? existing.name,
    description: candidate.description ?? existing.description ?? "",
    icon: candidate.icon ?? existing.icon ?? "",
    color: candidate.color ?? existing.color ?? "",
    sortOrder: candidate.sortOrder ?? existing.sortOrder,
    isActive: candidate.isActive ?? existing.isActive,
  };

  const result = validate(merged);
  if (!result.ok) return fail(result.error, result.fieldErrors);

  if (result.value.name.toLowerCase() !== existing.name.toLowerCase()) {
    const nameClash = await assertNameFree(result.value.name, candidate.id);
    if (nameClash) return fail(nameClash);
  }

  const db = await getDb();
  await db.update(categories).set(result.value).where(eq(categories.id, candidate.id));

  await logAudit("category.update", "category", candidate.id, { name: result.value.name });
  revalidatePath("/", "layout");
  return ok(`Category "${result.value.name}" updated.`);
}

/**
 * Deleting a category never silently deletes its websites (§6.3): the caller
 * must say whether they should be reassigned or become uncategorized.
 */
export async function deleteCategoryAction(
  id: string,
  strategy: "reassign" | "uncategorize",
  targetCategoryId?: string | null,
): Promise<ActionResult> {
  await requireUser();
  if (!UUID.test(id)) return fail("Invalid category.");

  const existing = await getCategoryById(id);
  if (!existing) return fail("That category no longer exists.");

  const db = await getDb();

  if (strategy === "reassign") {
    if (!targetCategoryId || !UUID.test(targetCategoryId)) {
      return fail("Choose which category the websites should move to.");
    }
    if (targetCategoryId === id) return fail("Choose a different category to move the websites to.");
    const target = await getCategoryById(targetCategoryId);
    if (!target) return fail("The target category no longer exists.");
  }

  const affected = await db
    .select({ id: websites.id })
    .from(websites)
    .where(eq(websites.categoryId, id));

  await db.transaction(async (tx) => {
    if (affected.length > 0) {
      await tx
        .update(websites)
        .set({ categoryId: strategy === "reassign" ? targetCategoryId! : null })
        .where(inArray(websites.id, affected.map((w) => w.id)));
    }
    await tx.delete(categories).where(eq(categories.id, id));
  });

  await logAudit("category.delete", "category", id, {
    name: existing.name,
    movedWebsites: affected.length,
    strategy,
  });
  revalidatePath("/", "layout");

  const moved =
    affected.length === 0
      ? ""
      : ` ${affected.length} website${affected.length === 1 ? "" : "s"} ${
          strategy === "reassign" ? "reassigned" : "moved to Uncategorized"
        }.`;
  return ok(`Category "${existing.name}" deleted.${moved}`);
}

export async function moveCategoryAction(id: string, direction: "up" | "down"): Promise<ActionResult> {
  await requireUser();
  if (!UUID.test(id)) return fail("Invalid category.");

  const db = await getDb();
  const all = await db
    .select({ id: categories.id, sortOrder: categories.sortOrder })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.name));

  const index = all.findIndex((c) => c.id === id);
  if (index === -1) return fail("That category no longer exists.");
  const swapWith = direction === "up" ? all[index - 1] : all[index + 1];
  if (!swapWith) return ok("Already at the edge of the list.");

  await db.transaction(async (tx) => {
    await tx.update(categories).set({ sortOrder: swapWith.sortOrder }).where(eq(categories.id, all[index].id));
    await tx.update(categories).set({ sortOrder: all[index].sortOrder }).where(eq(categories.id, swapWith.id));
  });

  await logAudit("category.reorder", "category", id, { direction });
  revalidatePath("/", "layout");
  return ok("Category order updated.");
}

