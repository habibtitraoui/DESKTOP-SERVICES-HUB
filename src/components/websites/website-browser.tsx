"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowUpDown, Clock, EyeOff, Flame, Plus, Search, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { WebsiteCard } from "@/components/websites/website-card";
import { WebsiteFormDialog } from "@/components/websites/website-form-dialog";
import { DeleteWebsiteDialog } from "@/components/websites/delete-website-dialog";
import { SORT_OPTIONS, type SortKey } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import type { CategoryDto, WebsiteDto } from "@/lib/queries";

type View = "all" | "favorites" | "recent" | "added" | "inactive";

const VIEWS: { value: View; label: string }[] = [
  { value: "all", label: "All websites" },
  { value: "favorites", label: "Favourites" },
  { value: "recent", label: "Recently opened" },
  { value: "added", label: "Recently added" },
  { value: "inactive", label: "Inactive links" },
];

const WEEK = 7 * 24 * 60 * 60 * 1000;

function sortWebsites(list: WebsiteDto[], sort: SortKey): WebsiteDto[] {
  const copy = [...list];
  switch (sort) {
    case "name":
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case "created":
      return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    case "updated":
      return copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    case "opens":
      return copy.sort(
        (a, b) =>
          b.openCount - a.openCount || (b.lastOpenedAt ?? "").localeCompare(a.lastOpenedAt ?? ""),
      );
    case "custom":
    default:
      return copy.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  }
}

export function WebsiteBrowser({
  activeWebsites,
  inactiveWebsites,
  categories,
  density = "comfortable",
  iconMode = "favicon",
  defaultSort = "custom",
  initialQuery = "",
  initialCategoryId = "",
  initialView = "all",
  allowCreate = true,
  autoOpenCreate = false,
}: {
  activeWebsites: WebsiteDto[];
  inactiveWebsites: WebsiteDto[];
  categories: CategoryDto[];
  density?: "comfortable" | "compact";
  iconMode?: "favicon" | "initials";
  defaultSort?: SortKey;
  initialQuery?: string;
  initialCategoryId?: string;
  initialView?: View;
  allowCreate?: boolean;
  autoOpenCreate?: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState(initialQuery);
  const [categoryId, setCategoryId] = React.useState(initialCategoryId);
  const [view, setView] = React.useState<View>(initialView);
  const [sort, setSort] = React.useState<SortKey>(defaultSort);
  const [editing, setEditing] = React.useState<WebsiteDto | null>(null);
  const [creating, setCreating] = React.useState(autoOpenCreate);
  const [deleting, setDeleting] = React.useState<WebsiteDto | null>(null);

  const pool = view === "inactive" ? inactiveWebsites : activeWebsites;

  const visible = React.useMemo(() => {
    const q = query.trim().toLowerCase();

    let list = pool.filter((website) => {
      if (categoryId && website.categoryId !== categoryId) return false;

      if (view === "favorites" && !website.isFavorite) return false;
      if (view === "recent" && website.openCount === 0) return false;
      if (view === "added" && Date.now() - new Date(website.createdAt).getTime() > WEEK) return false;

      if (!q) return true;
      const haystack = [
        website.name,
        website.description ?? "",
        website.url,
        website.customLabel ?? "",
        website.category?.name ?? "",
        ...website.tags,
      ]
        .join(" \u0001 ")
        .toLowerCase();
      return q.split(/\s+/).every((token) => haystack.includes(token));
    });

    if (view === "recent") {
      list = list.sort((a, b) => (b.lastOpenedAt ?? "").localeCompare(a.lastOpenedAt ?? ""));
    } else {
      list = sortWebsites(list, sort);
    }

    return list;
  }, [pool, query, categoryId, view, sort]);

  const filtersActive = Boolean(query.trim()) || Boolean(categoryId) || view !== "all";
  const canCreateHere = allowCreate && view !== "inactive";

  function clearFilters() {
    setQuery("");
    setCategoryId("");
    setView("all");
    router.replace(window.location.pathname, { scroll: false });
  }

  const gridColumns = cn(
    "grid gap-3",
    density === "compact"
      ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4",
  );

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name, description, tag or category…"
              className="pl-9 pr-9"
              aria-label="Search websites"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <Select value={view} onValueChange={(value) => setView(value as View)}>
              <SelectTrigger className="w-[10.5rem]" aria-label="Filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VIEWS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={sort} onValueChange={(value) => setSort(value as SortKey)}>
              <SelectTrigger className="w-[11rem]" aria-label="Sort">
                <ArrowUpDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <span className="flex w-full items-center justify-between gap-3">
                      {option.label}
                      <span className="text-[0.65rem] text-muted-foreground">{option.hint}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {allowCreate ? (
              <Button onClick={() => setCreating(true)}>
                <Plus className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Add website</span>
              </Button>
            ) : null}
          </div>
        </div>

        {/* Category chips */}
        <div className="scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
          <button
            type="button"
            onClick={() => setCategoryId("")}
            className={cn(
              "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              !categoryId
                ? "border-primary/40 bg-primary/12 text-primary"
                : "border-border bg-card text-muted-foreground hover:border-foreground/20 hover:text-foreground",
            )}
          >
            All categories
            <span className="tabular-nums opacity-70">{activeWebsites.length}</span>
          </button>

          {categories.map((category) => {
            const active = categoryId === category.id;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => setCategoryId(active ? "" : category.id)}
                className={cn(
                  "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-transparent text-white"
                    : "border-border bg-card text-muted-foreground hover:border-foreground/20 hover:text-foreground",
                )}
                style={active ? { backgroundColor: category.color ?? "#0d9488" } : undefined}
              >
                {!active && category.color ? (
                  <span className="size-1.5 rounded-full" style={{ backgroundColor: category.color }} aria-hidden="true" />
                ) : null}
                {category.name}
                <span className="tabular-nums opacity-70">{category.websiteCount}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Result count */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Showing <span className="font-medium text-foreground tabular-nums">{visible.length}</span> of{" "}
          <span className="tabular-nums">{pool.length}</span>
          {view === "inactive" ? " inactive" : ""} shortcut{pool.length === 1 ? "" : "s"}
        </p>
        {filtersActive ? (
          <Button variant="ghost" size="xs" onClick={clearFilters} className="text-muted-foreground">
            <X className="size-3" aria-hidden="true" />
            Clear filters
          </Button>
        ) : null}
      </div>

      {/* Grid */}
      {visible.length === 0 ? (
        <EmptyState
          icon={
            view === "favorites" ? (
              <Star />
            ) : view === "recent" ? (
              <Clock />
            ) : view === "added" ? (
              <Flame />
            ) : view === "inactive" ? (
              <EyeOff />
            ) : query ? (
              <Search />
            ) : (
              <Plus />
            )
          }
          title={
            query
              ? `No results for “${query}”`
              : view === "favorites"
                ? "No favourites yet"
                : view === "recent"
                  ? "Nothing opened recently"
                  : view === "added"
                    ? "Nothing added this week"
                    : view === "inactive"
                      ? "No inactive shortcuts"
                      : categoryId
                        ? "This category is empty"
                        : "Your directory is empty"
          }
          description={
            query
              ? "Try a different name, tag or category — search covers all of them."
              : view === "favorites"
                ? "Mark a website as a favourite to pin it here and on the dashboard."
                : view === "inactive"
                  ? "Deactivated shortcuts are listed here so you can restore them."
                  : "Add the external websites you use most and open them with a single click."
          }
          action={
            query || filtersActive ? (
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : canCreateHere ? (
              <Button size="sm" onClick={() => setCreating(true)}>
                <Plus className="size-4" aria-hidden="true" />
                Add your first website
              </Button>
            ) : null
          }
        />
      ) : (
        <div className={gridColumns}>
          {visible.map((website) => (
            <WebsiteCard
              key={website.id}
              website={website}
              density={density}
              iconMode={iconMode}
              onEdit={setEditing}
              onDelete={setDeleting}
            />
          ))}
        </div>
      )}

      <WebsiteFormDialog
        open={creating || Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) {
            setCreating(false);
            setEditing(null);
          }
        }}
        website={editing}
        categories={categories}
        nextSortOrder={activeWebsites.length}
        defaultCategoryId={categoryId || undefined}
      />

      <DeleteWebsiteDialog
        website={deleting}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      />
    </div>
  );
}
