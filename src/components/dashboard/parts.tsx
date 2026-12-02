"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WebsiteIcon } from "@/components/shared/website-icon";
import { useCommandPalette } from "@/components/layout/command-palette";
import { recordVisitAction } from "@/lib/actions/websites";
import { safeHref, hostnameOf } from "@/lib/url";
import { timeAgo } from "@/lib/utils";
import type { RecentVisitDto, WebsiteDto } from "@/lib/queries";

/** Prominent dashboard search — opens the command palette with live results (§7.1). */
export function SearchTrigger({ count }: { count: number }) {
  const { setOpen } = useCommandPalette();

  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="group flex h-12 w-full cursor-pointer items-center gap-3 rounded-xl border border-border bg-card px-4 text-left shadow-card transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
      aria-label="Search all websites"
    >
      <Search className="size-4.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
      <span className="flex-1 truncate text-sm text-muted-foreground">
        Search {count} website{count === 1 ? "" : "s"} by name, tag or category…
      </span>
      <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[0.62rem] leading-none text-muted-foreground sm:block">
        ⌘K
      </kbd>
    </button>
  );
}

/** Compact tile for the favourites quick-access rail (§4.4, §8). */
export function QuickAccessTile({
  website,
  iconMode,
}: {
  website: WebsiteDto;
  iconMode: "favicon" | "initials";
}) {
  const router = useRouter();
  const href = safeHref(website.url);

  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => void recordVisitAction(website.id).then(() => router.refresh())}
      className="group flex w-[8.75rem] shrink-0 flex-col items-center gap-2.5 rounded-xl border border-border bg-card p-3.5 text-center shadow-card transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-pop"
    >
      <WebsiteIcon
        website={{
          name: website.name,
          url: website.url,
          icon: website.icon,
          categoryColor: website.category?.color,
        }}
        size="lg"
        iconMode={iconMode}
      />
      <span className="line-clamp-2 w-full text-xs leading-tight font-medium text-foreground">{website.name}</span>
      <span className="w-full truncate text-[0.65rem] text-muted-foreground/80">{hostnameOf(website.url)}</span>
    </a>
  );
}

export function QuickAccessRail({
  websites,
  iconMode,
}: {
  websites: WebsiteDto[];
  iconMode: "favicon" | "initials";
}) {
  return (
    <div className="scrollbar-none -mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1">
      {websites.map((website) => (
        <QuickAccessTile key={website.id} website={website} iconMode={iconMode} />
      ))}
    </div>
  );
}

/** One row of the "recently opened" list (§9). */
export function RecentRow({ visit, iconMode }: { visit: RecentVisitDto; iconMode: "favicon" | "initials" }) {
  const router = useRouter();
  const href = safeHref(visit.url);
  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => void recordVisitAction(visit.websiteId).then(() => router.refresh())}
      className="group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent"
    >
      <WebsiteIcon
        website={{
          name: visit.name,
          url: visit.url,
          icon: visit.icon,
          categoryColor: visit.category?.color,
        }}
        size="sm"
        iconMode={iconMode}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">{visit.name}</span>
        <span className="block truncate text-[0.7rem] text-muted-foreground">
          {visit.category?.name ?? "Uncategorised"} · {timeAgo(visit.openedAt)}
        </span>
      </span>
      <span className="shrink-0 text-[0.68rem] tabular-nums text-muted-foreground/80">
        {visit.openCount}×
      </span>
      <ArrowUpRight
        className="size-4 shrink-0 text-muted-foreground/50 transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-primary"
        aria-hidden="true"
      />
    </a>
  );
}

export function EmptyRailAction({ href, label }: { href: string; label: string }) {
  return (
    <Button asChild variant="outline" size="sm">
      <a href={href}>{label}</a>
    </Button>
  );
}
