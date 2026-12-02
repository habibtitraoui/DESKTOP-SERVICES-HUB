import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { listCategories, listWebsites } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { WebsiteBrowser } from "@/components/websites/website-browser";

export const metadata: Metadata = { title: "Favourites" };

export default async function FavoritesPage() {
  await requireUser();

  const [settings, categories, all] = await Promise.all([
    getSettings(),
    listCategories({ includeInactive: true }),
    listWebsites({ includeInactive: true }),
  ]);

  const active = all.filter((website) => website.isActive);
  const inactive = all.filter((website) => !website.isActive);
  const count = active.filter((website) => website.isFavorite).length;

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">Favourites</h2>
        <p className="text-sm text-muted-foreground">
          {count === 0
            ? "No favourites yet — star a website from the All Websites page to pin it here."
            : `${count} pinned shortcut${count === 1 ? "" : "s"}. Favourites are independent of categories, so a website can be both.`}
        </p>
      </header>

      <WebsiteBrowser
        activeWebsites={active}
        inactiveWebsites={inactive}
        categories={categories}
        density={settings.cardDensity}
        iconMode={settings.iconMode}
        defaultSort={settings.defaultSort}
        initialView="favorites"
        allowCreate={false}
      />
    </div>
  );
}
