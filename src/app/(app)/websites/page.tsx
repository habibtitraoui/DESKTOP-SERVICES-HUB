import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { listCategories, listWebsites } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { WebsiteBrowser } from "@/components/websites/website-browser";

export const metadata: Metadata = { title: "All Websites" };

type SearchParams = Promise<{ q?: string; category?: string; new?: string }>;

export default async function WebsitesPage({ searchParams }: { searchParams: SearchParams }) {
  await requireUser();

  const params = await searchParams;
  const [settings, categories, all] = await Promise.all([
    getSettings(),
    listCategories({ includeInactive: true }),
    listWebsites({ includeInactive: true }),
  ]);

  const active = all.filter((website) => website.isActive);
  const inactive = all.filter((website) => !website.isActive);

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">All Websites</h2>
        <p className="text-sm text-muted-foreground">
          Every shortcut in the directory. Search and filters update as you type; clicking a card opens the website in
          a new tab.
        </p>
      </header>

      <WebsiteBrowser
        activeWebsites={active}
        inactiveWebsites={inactive}
        categories={categories}
        density={settings.cardDensity}
        iconMode={settings.iconMode}
        defaultSort={settings.defaultSort}
        initialQuery={params.q ?? ""}
        initialCategoryId={params.category ?? ""}
        autoOpenCreate={params.new === "1"}
      />
    </div>
  );
}
