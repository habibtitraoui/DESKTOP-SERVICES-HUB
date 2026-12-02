"use server";

import { sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { categories, websiteTags, websites } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { hostnameOf, normalizeUrl, parseCsv, validateUrl } from "@/lib/url";
import { backupSchemaV1, importRowSchema as importRowSchemaRef, parseTags } from "@/lib/validation";
import { DEFAULT_SETTINGS, saveSettings, type Settings } from "@/lib/settings";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import type {
  ImportIssue,
  ImportPreview,
  ImportRowView,
  RestorePreview,
} from "@/lib/import-types";

const MAX_BYTES = 4 * 1024 * 1024;

// ---------------------------------------------------------------------------
// Parsing helpers
// ---------------------------------------------------------------------------

function toBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (value === null || value === undefined) return null;
  const text = String(value).trim().toLowerCase();
  if (!text) return null;
  if (["1", "true", "yes", "y", "on", "favourite", "favorite"].includes(text)) return true;
  if (["0", "false", "no", "n", "off"].includes(text)) return false;
  return null;
}

type LooseRecord = Record<string, unknown>;

function pick(row: LooseRecord, keys: string[]): unknown {
  const entries = Object.entries(row);
  for (const key of keys) {
    const wanted = key.toLowerCase();
    const hit = entries.find(([k]) => k.trim().toLowerCase() === wanted);
    if (hit && hit[1] !== null && hit[1] !== undefined && String(hit[1]).trim() !== "") {
      return hit[1];
    }
  }
  return undefined;
}

function toRowView(raw: LooseRecord): ImportRowView | null {
  const name = String(pick(raw, ["name", "website name", "website_name", "title", "label name"]) ?? "").trim();
  const url = String(pick(raw, ["url", "website url", "website_url", "link", "href", "address"]) ?? "").trim();
  if (!name || !url) return null;

  const description = String(pick(raw, ["description", "notes", "summary"]) ?? "").trim();
  const category = String(pick(raw, ["category", "category name", "category_name"]) ?? "").trim();
  const customLabel = String(pick(raw, ["custom_label", "custom label", "customlabel", "label"]) ?? "").trim();
  const sortRaw = pick(raw, ["sort_order", "sortorder", "order", "display order", "display_order"]);

  return {
    name: name.slice(0, 190),
    url,
    description: description ? description.slice(0, 600) : null,
    category: category ? category.slice(0, 120) : null,
    tags: parseTags(pick(raw, ["tags", "tag"]) as string | string[] | undefined),
    isFavorite: toBoolean(pick(raw, ["is_favorite", "favorite", "favourite", "isfavorite"])) ?? false,
    isActive: toBoolean(pick(raw, ["is_active", "active", "isactive"])) ?? true,
    customLabel: customLabel ? customLabel.slice(0, 60) : null,
    sortOrder: sortRaw === undefined ? null : Number.parseInt(String(sortRaw), 10) || 0,
  };
}

function rowsFromCsv(text: string): { rows: LooseRecord[]; header: string[] } {
  const table = parseCsv(text.replace(/^\uFEFF/, ""));
  if (table.length === 0) return { rows: [], header: [] };
  const header = table[0].map((h) => h.trim());
  const rows = table.slice(1).map((cells) => {
    const record: LooseRecord = {};
    header.forEach((key, i) => {
      record[key] = cells[i] ?? "";
    });
    return record;
  });
  return { rows, header };
}

function rowsFromJson(text: string): { rows: LooseRecord[]; format: "json" | "backup"; document: unknown } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("That file is not valid JSON.");
  }

  if (Array.isArray(parsed)) {
    return { rows: parsed as LooseRecord[], format: "json", document: parsed };
  }

  if (parsed && typeof parsed === "object") {
    const doc = parsed as LooseRecord;
    if (Array.isArray(doc.websites)) {
      const isBackup = doc.app === "desktop-services-hub" && doc.version === 1;
      return { rows: doc.websites as LooseRecord[], format: isBackup ? "backup" : "json", document: doc };
    }
    if (Array.isArray(doc.links)) {
      return { rows: doc.links as LooseRecord[], format: "json", document: doc };
    }
  }

  throw new Error("Unrecognised JSON structure — expected an array of links, or an object with a `websites` array.");
}

// ---------------------------------------------------------------------------
// Preview
// ---------------------------------------------------------------------------

export async function previewImportAction(text: string): Promise<ActionResult<ImportPreview>> {
  await requireUser();

  if (typeof text !== "string" || text.trim().length === 0) return fail("The file is empty.");
  if (text.length > MAX_BYTES) return fail("That file is too large (limit 4 MB).");

  let rawRows: LooseRecord[];
  let format: ImportPreview["format"];

  try {
    const trimmed = text.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      const result = rowsFromJson(trimmed);
      rawRows = result.rows;
      format = result.format;
    } else {
      rawRows = rowsFromCsv(trimmed).rows;
      format = "csv";
    }
  } catch (error) {
    return fail((error as Error).message || "Could not read that file.");
  }

  const db = await getDb();
  const existing = await db
    .select({ url: websites.url, name: websites.name })
    .from(websites);
  const existingByNormalised = new Map<string, string>();
  for (const row of existing) {
    const key = normalizeUrl(row.url) ?? row.url.toLowerCase();
    existingByNormalised.set(key, row.name);
  }

  const existingCategories = await db.select({ name: categories.name }).from(categories);
  const knownCategoryNames = new Set(existingCategories.map((c) => c.name.trim().toLowerCase()));

  const issues: ImportIssue[] = [];
  const ready: ImportRowView[] = [];
  const seenInFile = new Set<string>();
  const categoriesToCreate = new Set<string>();
  const sample: ImportPreview["sample"] = [];

  let duplicates = 0;
  let invalid = 0;

  rawRows.forEach((raw, index) => {
    const rowNumber = index + 2; // +1 for the header, +1 for 1-based rows
    const view = toRowView(raw);
    if (!view) {
      invalid += 1;
      issues.push({ row: rowNumber, message: "Missing a name or URL." });
      sample.push({ name: String(raw.name ?? ""), url: String(raw.url ?? ""), category: null, status: "invalid" });
      return;
    }

    const check = validateUrl(view.url);
    if (!check.ok) {
      invalid += 1;
      issues.push({ row: rowNumber, message: check.error });
      sample.push({ name: view.name, url: view.url, category: view.category, status: "invalid" });
      return;
    }

    view.url = check.value;
    const key = check.value.toLowerCase();

    if (existingByNormalised.has(key)) {
      duplicates += 1;
      issues.push({
        row: rowNumber,
        message: `Already in the directory as "${existingByNormalised.get(key)}" (${hostnameOf(check.value)}).`,
      });
      sample.push({ name: view.name, url: view.url, category: view.category, status: "duplicate" });
      return;
    }

    if (seenInFile.has(key)) {
      duplicates += 1;
      issues.push({ row: rowNumber, message: "Repeated inside the file — only the first copy is imported." });
      sample.push({ name: view.name, url: view.url, category: view.category, status: "duplicate" });
      return;
    }

    seenInFile.add(key);
    ready.push(view);
    if (view.category && !knownCategoryNames.has(view.category.trim().toLowerCase())) {
      categoriesToCreate.add(view.category.trim());
    }
    sample.push({ name: view.name, url: view.url, category: view.category, status: "new" });
  });

  const preview: ImportPreview = {
    format,
    totalRows: rawRows.length,
    ready: ready.length,
    duplicates,
    invalid,
    issues: issues.slice(0, 40),
    categoriesToCreate: [...categoriesToCreate].sort(),
    categoriesExisting: existingCategories.map((c) => c.name).sort(),
    sample: sample.slice(0, 25),
    payload: ready,
  };

  return ok(undefined, preview);
}

// ---------------------------------------------------------------------------
// Commit import (§12.4)
// ---------------------------------------------------------------------------

export async function commitImportAction(rows: ImportRowView[]): Promise<ActionResult> {
  await requireUser();
  if (!Array.isArray(rows) || rows.length === 0) return fail("Nothing to import.");
  if (rows.length > 2000) return fail("That is too many rows for one import (limit 2000).");

  const db = await getDb();

  // Re-validate everything server side — the preview is not trusted input.
  const existing = await db.select({ url: websites.url }).from(websites);
  const known = new Set(existing.map((row) => (normalizeUrl(row.url) ?? row.url).toLowerCase()));

  const categoryRows = await db.select({ id: categories.id, name: categories.name }).from(categories);
  const categoryIdByName = new Map(categoryRows.map((c) => [c.name.trim().toLowerCase(), c.id]));

  const accepted: ImportRowView[] = [];
  const seen = new Set<string>();
  let skipped = 0;

  for (const raw of rows) {
    const parsed = z
      .object({
        name: z.string().trim().min(1).max(190),
        url: z.string().trim().min(1),
        description: z.string().max(600).nullable().optional(),
        category: z.string().max(120).nullable().optional(),
        tags: z.array(z.string()).max(20).optional(),
        isFavorite: z.boolean().optional(),
        isActive: z.boolean().optional(),
        customLabel: z.string().max(60).nullable().optional(),
        sortOrder: z.number().int().min(0).max(9999).nullable().optional(),
      })
      .safeParse(raw);

    if (!parsed.success) {
      skipped += 1;
      continue;
    }

    const check = validateUrl(parsed.data.url);
    if (!check.ok) {
      skipped += 1;
      continue;
    }
    const key = check.value.toLowerCase();
    if (known.has(key) || seen.has(key)) {
      skipped += 1;
      continue;
    }
    seen.add(key);
    accepted.push({
      name: parsed.data.name,
      url: check.value,
      description: parsed.data.description ?? null,
      category: parsed.data.category ?? null,
      tags: parseTags(parsed.data.tags ?? []),
      isFavorite: parsed.data.isFavorite ?? false,
      isActive: parsed.data.isActive ?? true,
      customLabel: parsed.data.customLabel ?? null,
      sortOrder: parsed.data.sortOrder ?? null,
    });
  }

  if (accepted.length === 0) {
    return fail("No new links to import — every row was a duplicate or invalid.");
  }

  // Create any categories that do not exist yet.
  for (const row of accepted) {
    if (!row.category) continue;
    const key = row.category.trim().toLowerCase();
    if (categoryIdByName.has(key)) continue;

    const [created] = await db
      .insert(categories)
      .values({ name: row.category.trim(), sortOrder: categoryIdByName.size })
      .onConflictDoNothing({ target: categories.name })
      .returning({ id: categories.id, name: categories.name });

    if (created) categoryIdByName.set(created.name.toLowerCase(), created.id);
    else {
      const found = await db
        .select({ id: categories.id, name: categories.name })
        .from(categories)
        .where(sql`lower(${categories.name}) = ${key}`)
        .limit(1);
      if (found[0]) categoryIdByName.set(found[0].name.toLowerCase(), found[0].id);
    }
  }

  let order = 0;
  for (const row of accepted) {
    const categoryId = row.category ? (categoryIdByName.get(row.category.trim().toLowerCase()) ?? null) : null;

    const [created] = await db
      .insert(websites)
      .values({
        name: row.name,
        url: row.url,
        description: row.description,
        categoryId,
        customLabel: row.customLabel,
        isFavorite: row.isFavorite,
        isActive: row.isActive,
        sortOrder: row.sortOrder ?? order,
      })
      .returning({ id: websites.id });

    if (row.tags.length > 0) {
      await db.insert(websiteTags).values(row.tags.map((tagName) => ({ websiteId: created.id, tagName })));
    }
    order += 1;
  }

  await logAudit("data.import", "website", null, { imported: accepted.length, skipped });
  revalidatePath("/", "layout");
  return ok(`Imported ${accepted.length} link${accepted.length === 1 ? "" : "s"}${skipped ? `, skipped ${skipped}` : ""}.`);
}

// ---------------------------------------------------------------------------
// Backup restore (§12.4, acceptance test 12)
// ---------------------------------------------------------------------------

export async function previewRestoreAction(text: string): Promise<ActionResult<RestorePreview>> {
  await requireUser();
  if (typeof text !== "string" || text.trim().length === 0) return fail("The file is empty.");
  if (text.length > MAX_BYTES) return fail("That file is too large (limit 4 MB).");

  let document: unknown;
  try {
    document = JSON.parse(text);
  } catch {
    return fail("That file is not valid JSON.");
  }

  const parsed = backupSchemaV1.safeParse(document);
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, 6).map((i) => `${i.path.join(".") || "file"}: ${i.message}`);
    return fail("That does not look like a Desktop Services Hub backup.", { _form: issues.join(" · ") });
  }

  const backup = parsed.data;
  const nestedWebsites = backup.categories.reduce(
    (sum, c) => sum + (c.websites?.length ?? 0),
    0,
  );
  const websiteCount = (backup.websites?.length ?? 0) + nestedWebsites;

  const preview: RestorePreview = {
    format: "backup",
    valid: true,
    categoryCount: backup.categories.length,
    websiteCount,
    hasSettings: !!backup.settings && Object.keys(backup.settings).length > 0,
    exportedAt: backup.exportedAt ?? null,
    issues: [],
    payload: backup,
  };

  return ok(undefined, preview);
}

export async function restoreBackupAction(
  document: unknown,
  mode: "replace" | "merge",
): Promise<ActionResult> {
  await requireUser();

  const parsed = backupSchemaV1.safeParse(document);
  if (!parsed.success) return fail("That backup could not be validated.");
  const backup = parsed.data;

  const db = await getDb();

  if (mode === "replace") {
    await db.delete(websites);
    await db.delete(categories);
  }

  // In merge mode, never create a second shortcut for a URL that already exists.
  const known = new Set<string>();
  if (mode === "merge") {
    const existingRows = await db.select({ url: websites.url }).from(websites);
    for (const row of existingRows) {
      known.add((normalizeUrl(row.url) ?? row.url).toLowerCase());
    }
  }

  let imported = 0;
  let createdCategories = 0;
  let skippedDuplicates = 0;

  await db.transaction(async (tx) => {
    const categoryIds = new Map<string, string>();

    for (const cat of backup.categories) {
      const existing = await tx
        .select({ id: categories.id })
        .from(categories)
        .where(sql`lower(${categories.name}) = ${cat.name.toLowerCase()}`)
        .limit(1);

      let id = existing[0]?.id;
      if (!id) {
        const [created] = await tx
          .insert(categories)
          .values({
            name: cat.name,
            description: cat.description ?? null,
            icon: cat.icon ?? null,
            color: cat.color ?? null,
            sortOrder: cat.sortOrder ?? categoryIds.size,
            isActive: cat.isActive ?? true,
          })
          .returning({ id: categories.id });
        id = created.id;
        createdCategories += 1;
      }
      categoryIds.set(cat.name.toLowerCase(), id);
    }

    const insertWebsite = async (
      row: z.infer<typeof importRowSchemaRef>,
      categoryName: string | null,
      fallbackOrder: number,
    ) => {
      const check = validateUrl(row.url);
      if (!check.ok || !row.name) return;

      const key = check.value.toLowerCase();
      if (known.has(key)) {
        skippedDuplicates += 1;
        return;
      }
      known.add(key);

      const categoryId = categoryName ? (categoryIds.get(categoryName.toLowerCase()) ?? null) : null;
      const [created] = await tx
        .insert(websites)
        .values({
          name: row.name,
          url: check.value,
          description: row.description ?? null,
          categoryId,
          customLabel: row.customLabel ?? null,
          isFavorite: row.isFavorite ?? false,
          isActive: row.isActive ?? true,
          sortOrder: row.sortOrder ?? fallbackOrder,
        })
        .returning({ id: websites.id });

      const tags = parseTags(row.tags ?? []);
      if (tags.length > 0) {
        await tx.insert(websiteTags).values(tags.map((tagName) => ({ websiteId: created.id, tagName })));
      }
      imported += 1;
    };

    for (const cat of backup.categories) {
      for (const row of cat.websites ?? []) {
        await insertWebsite(row, cat.name, imported);
      }
    }
    for (const row of backup.websites ?? []) {
      await insertWebsite(row, row.category ?? null, imported);
    }
  });

  if (backup.settings) {
    const patch: Partial<Settings> = {};
    for (const [key, value] of Object.entries(backup.settings)) {
      if (key in defaultSettingsKeys()) {
        (patch as Record<string, unknown>)[key] = value;
      }
    }
    if (Object.keys(patch).length > 0) {
      await saveSettings(normaliseSettings(patch));
    }
  }

  await logAudit("data.restore", "website", null, {
    mode,
    imported,
    createdCategories,
    skippedDuplicates,
  });
  revalidatePath("/", "layout");

  const skipped =
    skippedDuplicates > 0 ? `, ${skippedDuplicates} already present and left untouched` : "";
  return ok(
    `Backup restored — ${imported} link${imported === 1 ? "" : "s"} across ${
      backup.categories.length
    } categor${backup.categories.length === 1 ? "y" : "ies"}${skipped}.`,
  );
}

function defaultSettingsKeys(): Record<string, true> {
  return DEFAULT_SETTINGS as unknown as Record<string, true>;
}

function normaliseSettings(patch: Partial<Settings>): Partial<Settings> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    const fallback = (DEFAULT_SETTINGS as unknown as Record<string, unknown>)[key];
    result[key] =
      typeof fallback === "boolean"
        ? String(value) === "true"
        : typeof fallback === "number"
          ? Number(value)
          : String(value);
  }
  return result as Partial<Settings>;
}

