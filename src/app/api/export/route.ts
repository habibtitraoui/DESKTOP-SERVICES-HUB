import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { listCategories, listWebsites } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { csvSafe, toCsv } from "@/lib/url";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

function download(filename: string, body: string, contentType: string) {
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

const stamp = () => new Date().toISOString().slice(0, 10);

/**
 * Data export (§12.4).
 *
 *   GET /api/export?format=csv         all website links as CSV
 *   GET /api/export?format=categories  categories as CSV
 *   GET /api/export?format=json        all website links as JSON
 *   GET /api/export?format=backup      complete backup (categories + links + settings)
 */
export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const format = request.nextUrl.searchParams.get("format") ?? "csv";

  try {
    if (format === "categories") {
      const rows = await listCategories({ includeInactive: true });
      const csv = toCsv(
        ["name", "description", "icon", "color", "sort_order", "is_active", "websites"],
        rows.map((r) => [r.name, r.description ?? "", r.icon ?? "", r.color ?? "", r.sortOrder, r.isActive, r.websiteCount]),
      );
      await logAudit("data.export", "category", null, { format });
      return download(`categories-${stamp()}.csv`, csv, "text/csv; charset=utf-8");
    }

    if (format === "json" || format === "csv") {
      const rows = await listWebsites({ includeInactive: true });

      if (format === "json") {
        const payload = JSON.stringify(
          {
            app: "desktop-services-hub",
            kind: "websites",
            exportedAt: new Date().toISOString(),
            count: rows.length,
            websites: rows.map((w) => ({
              id: w.id,
              name: w.name,
              url: w.url,
              description: w.description,
              category: w.category?.name ?? null,
              tags: w.tags,
              custom_label: w.customLabel,
              is_favorite: w.isFavorite,
              is_active: w.isActive,
              sort_order: w.sortOrder,
              open_count: w.openCount,
            })),
          },
          null,
          2,
        );
        await logAudit("data.export", "website", null, { format });
        return download(`websites-${stamp()}.json`, payload, "application/json; charset=utf-8");
      }

      const csv = toCsv(
        ["name", "url", "description", "category", "tags", "custom_label", "is_favorite", "is_active", "sort_order"],
        rows.map((w) => [
          w.name,
          w.url,
          w.description ?? "",
          w.category?.name ?? "",
          w.tags.join(", "),
          w.customLabel ?? "",
          w.isFavorite,
          w.isActive,
          w.sortOrder,
        ]),
      );
      await logAudit("data.export", "website", null, { format });
      return download(`websites-${stamp()}.csv`, csv, "text/csv; charset=utf-8");
    }

    if (format === "backup") {
      const [rows, cats, settings] = await Promise.all([
        listWebsites({ includeInactive: true }),
        listCategories({ includeInactive: true }),
        getSettings(),
      ]);

      const byCategory = new Map<string, typeof rows>();
      const uncategorised: typeof rows = [];
      for (const website of rows) {
        if (website.categoryId) {
          const list = byCategory.get(website.categoryId) ?? [];
          list.push(website);
          byCategory.set(website.categoryId, list);
        } else {
          uncategorised.push(website);
        }
      }

      const payload = JSON.stringify(
        {
          app: "desktop-services-hub",
          version: 1,
          kind: "backup",
          exportedAt: new Date().toISOString(),
          settings: Object.fromEntries(Object.entries(settings).map(([k, v]) => [k, String(v)])),
          categories: cats.map((c) => ({
            name: c.name,
            description: c.description,
            icon: c.icon,
            color: c.color,
            sort_order: c.sortOrder,
            is_active: c.isActive,
            websites: (byCategory.get(c.id) ?? []).map((w) => ({
              id: w.id,
              name: w.name,
              url: w.url,
              description: w.description,
              tags: w.tags,
              custom_label: w.customLabel,
              is_favorite: w.isFavorite,
              is_active: w.isActive,
              sort_order: w.sortOrder,
            })),
          })),
          websites: uncategorised.map((w) => ({
            id: w.id,
            name: w.name,
            url: w.url,
            description: w.description,
            tags: w.tags,
            custom_label: w.customLabel,
            is_favorite: w.isFavorite,
            is_active: w.isActive,
            sort_order: w.sortOrder,
            category: null,
          })),
        },
        null,
        2,
      );

      await logAudit("data.export", "website", null, { format: "backup" });
      return download(`desktop-services-hub-backup-${stamp()}.json`, payload, "application/json; charset=utf-8");
    }

    return NextResponse.json({ error: "Unknown format." }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: "Export failed.", detail: csvSafe((error as Error).message) },
      { status: 500 },
    );
  }
}
