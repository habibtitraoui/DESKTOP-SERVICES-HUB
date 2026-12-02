import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Flame,
  FolderOpen,
  Globe,
  Layers,
  Plus,
  Star,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import {
  getFavorites,
  getRecentlyAdded,
  getStats,
  listCategories,
  listRecentVisits,
  listWebsites,
} from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { formatDate, greetingForNow, pluralise } from "@/lib/utils";
import { CategoryGlyph } from "@/components/shared/category-icon";
import { WebsiteCard } from "@/components/websites/website-card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  QuickAccessRail,
  RecentRow,
  SearchTrigger,
} from "@/components/dashboard/parts";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const [user, settings, stats, categories, favorites, recent, recentlyAdded] = await Promise.all([
    requireUser(),
    getSettings(),
    getStats(),
    listCategories(),
    getFavorites(),
    listRecentVisits(8),
    getRecentlyAdded(8),
  ]);

  const visibleCategories = settings.hideEmptyCategories
    ? categories.filter((category) => category.websiteCount > 0)
    : categories;

  const now = new Date();
  const today = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);

  const statCards = [
    {
      label: "Total websites",
      value: stats.totalWebsites,
      hint: stats.activeWebsites === stats.totalWebsites ? "all active" : `${stats.activeWebsites} active`,
      icon: Globe,
      tone: "text-sky-600 dark:text-sky-400 bg-sky-500/10",
    },
    {
      label: "Categories",
      value: stats.totalCategories,
      hint: pluralise(stats.activeCategories, "active", "active"),
      icon: Layers,
      tone: "text-violet-600 dark:text-violet-400 bg-violet-500/10",
    },
    {
      label: "Favourites",
      value: stats.favoriteCount,
      hint: "pinned to quick access",
      icon: Star,
      tone: "text-amber-600 dark:text-amber-400 bg-amber-500/10",
    },
    {
      label: "Recently added",
      value: stats.recentlyAdded,
      hint: "in the last 7 days",
      icon: Flame,
      tone: "text-teal-600 dark:text-teal-400 bg-teal-500/10",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome header (§4.2) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[0.7rem] font-medium tracking-wide text-muted-foreground">{today}</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
              {greetingForNow(now)},{" "}
              <span className="bg-gradient-to-r from-primary to-teal-400 bg-clip-text text-transparent">
                {user.username}
              </span>
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {pluralise(stats.totalWebsites, "shortcut")} across {pluralise(stats.totalCategories, "category")} —{" "}
              {pluralise(stats.totalOpens, "link", "links")} opened from this dashboard.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/websites"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground shadow-xs transition-colors hover:border-foreground/20 hover:bg-accent"
            >
              Browse all
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/websites?new=1"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
            >
              <Plus className="size-4" aria-hidden="true" />
              Add website
            </Link>
          </div>
        </div>

        <SearchTrigger count={stats.totalWebsites} />
      </section>

      {/* Statistics (§4.3) */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 shadow-card"
          >
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${card.tone}`}>
              <card.icon className="size-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xl leading-none font-semibold tracking-tight text-foreground tabular-nums">
                {card.value}
              </p>
              <p className="mt-1.5 truncate text-xs font-medium text-foreground/80">{card.label}</p>
              <p className="truncate text-[0.68rem] text-muted-foreground">{card.hint}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Quick access favourites (§4.4, §8) */}
      <section className="space-y-3">
        <SectionHeading
          icon={<Star className="size-4" aria-hidden="true" />}
          title="Quick access"
          subtitle="Your favourites"
          href="/favorites"
          linkLabel="All favourites"
        />
        {favorites.length === 0 ? (
          <EmptyState
            className="py-8"
            icon={<Star />}
            title="No favourites yet"
            description="Star the websites you open most and they will appear here, one click away."
            action={
              <Link
                href="/websites"
                className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent"
              >
                Browse websites
              </Link>
            }
          />
        ) : (
          <QuickAccessRail websites={favorites} iconMode={settings.iconMode} />
        )}
      </section>

      {/* Category overview (§4.5) */}
      <section className="space-y-3">
        <SectionHeading
          icon={<FolderOpen className="size-4" aria-hidden="true" />}
          title="Categories"
          subtitle="Jump straight to a group of services"
          href="/categories"
          linkLabel="Manage"
        />
        {visibleCategories.length === 0 ? (
          <EmptyState
            className="py-8"
            icon={<FolderOpen />}
            title="No categories yet"
            description="Create categories such as Visa & Travel or Banking to keep the directory organised."
            action={
              <Link
                href="/categories"
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                New category
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleCategories.map((category) => {
              const color = category.color ?? "#64748b";
              return (
                <Link
                  key={category.id}
                  href={`/websites?category=${category.id}`}
                  className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3.5 shadow-card transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-pop"
                  style={{ ["--tw-shadow-pop" as string]: "0 12px 28px -14px " + color + "66" }}
                >
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: `${color}1f`, color }}
                  >
                    <CategoryGlyph name={category.icon} className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-foreground">{category.name}</span>
                      {!category.isActive ? (
                        <span className="rounded bg-muted px-1 text-[0.6rem] text-muted-foreground">hidden</span>
                      ) : null}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {pluralise(category.websiteCount, "website")}
                    </span>
                  </span>
                  <ArrowRight
                    className="size-4 shrink-0 text-muted-foreground/40 transition-[transform,color] group-hover:translate-x-0.5 group-hover:text-foreground"
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Recently opened + recently added (§4.6, §9) */}
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        {settings.showRecent ? (
          <div className="rounded-xl border border-border bg-card shadow-card">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Clock className="size-4 text-muted-foreground" aria-hidden="true" />
                Recently opened
              </h3>
              <Link href="/recent" className="text-xs font-medium text-primary hover:underline">
                View all
              </Link>
            </div>
            <div className="p-2">
              {recent.length === 0 ? (
                <p className="px-2 py-8 text-center text-xs text-muted-foreground">
                  Shortcuts you open from this dashboard will be listed here.
                </p>
              ) : (
                <ul>
                  {recent.map((visit) => (
                    <li key={visit.websiteId}>
                      <RecentRow visit={visit} iconMode={settings.iconMode} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}

        <div className="rounded-xl border border-border bg-card shadow-card">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Flame className="size-4 text-muted-foreground" aria-hidden="true" />
              Recently added
            </h3>
            <Link href="/websites" className="text-xs font-medium text-primary hover:underline">
              Browse all
            </Link>
          </div>
          <div className="p-3">
            {recentlyAdded.length === 0 ? (
              <p className="px-2 py-8 text-center text-xs text-muted-foreground">
                Nothing here yet — add a website to get started.
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {recentlyAdded.slice(0, 6).map((website) => (
                  <WebsiteCard
                    key={website.id}
                    website={website}
                    density="compact"
                    iconMode={settings.iconMode}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Footer note */}
      <p className="text-[0.7rem] leading-relaxed text-muted-foreground/80">
        Directory last updated {formatDate(recentlyAdded[0]?.updatedAt ?? now)}. This dashboard only stores links and
        records your own clicks — it cannot see what happens inside the external websites you open.
      </p>
    </div>
  );
}

function SectionHeading({
  icon,
  title,
  subtitle,
  href,
  linkLabel,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div className="flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">{icon}</span>
        <div>
          <h3 className="text-sm leading-tight font-semibold tracking-tight text-foreground">{title}</h3>
          <p className="text-[0.7rem] leading-tight text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      <Link href={href} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
        {linkLabel}
        <ArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}
