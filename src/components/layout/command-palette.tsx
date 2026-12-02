"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Globe, Search, Settings, Star } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { WebsiteIcon } from "@/components/shared/website-icon";
import { recordVisitAction } from "@/lib/actions/websites";
import { safeHref } from "@/lib/url";
import { cn } from "@/lib/utils";
import type { WebsiteDto } from "@/lib/queries";

type Ctx = { open: boolean; setOpen: (open: boolean) => void };
const CommandPaletteContext = React.createContext<Ctx>({ open: false, setOpen: () => undefined });

export function useCommandPalette() {
  return React.useContext(CommandPaletteContext);
}

type Entry =
  | { kind: "website"; website: WebsiteDto; score: number }
  | { kind: "nav"; label: string; href: string; icon: typeof Globe; score: number };

const NAV_ENTRIES: { label: string; href: string; icon: typeof Globe }[] = [
  { label: "Go to Dashboard", href: "/dashboard", icon: Globe },
  { label: "Go to All Websites", href: "/websites", icon: Globe },
  { label: "Go to Categories", href: "/categories", icon: Globe },
  { label: "Go to Favourites", href: "/favorites", icon: Star },
  { label: "Go to Recently Opened", href: "/recent", icon: Globe },
  { label: "Go to Settings", href: "/settings", icon: Settings },
];

function scoreWebsite(query: string, website: WebsiteDto): number {
  if (!query) return website.isFavorite ? 2 : 1;
  const q = query.toLowerCase();
  const name = website.name.toLowerCase();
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

  if (!haystack.includes(q)) return -1;
  if (name === q) return 100;
  if (name.startsWith(q)) return 80;
  if (name.split(/\s+/).some((word) => word.startsWith(q))) return 65;
  if (website.tags.some((tag) => tag.toLowerCase().startsWith(q))) return 55;
  if (website.category?.name.toLowerCase().includes(q)) return 45;
  if (website.url.toLowerCase().includes(q)) return 35;
  return 20;
}

export function CommandPaletteProvider({
  websites,
  iconMode,
  children,
}: {
  websites: WebsiteDto[];
  iconMode: "favicon" | "initials";
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [cursor, setCursor] = React.useState(0);
  const router = useRouter();
  const listRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  React.useEffect(() => {
    if (open) {
      setQuery("");
      setCursor(0);
    }
  }, [open]);

  const entries = React.useMemo<Entry[]>(() => {
    const q = query.trim();
    const matched: Extract<Entry, { kind: "website" }>[] = [];

    for (const website of websites) {
      const score = scoreWebsite(q, website);
      if (score >= 0) matched.push({ kind: "website", website, score });
    }

    matched.sort((a, b) => b.score - a.score || a.website.name.localeCompare(b.website.name));
    const sites: Entry[] = matched.slice(0, q ? 12 : 8);

    const nav: Entry[] = NAV_ENTRIES.filter((entry) =>
      q ? entry.label.toLowerCase().includes(q.toLowerCase()) : true,
    )
      .slice(0, q ? 4 : 3)
      .map((entry) => ({ kind: "nav" as const, ...entry, score: 0 }));

    return [...sites, ...nav];
  }, [query, websites]);

  React.useEffect(() => {
    setCursor(0);
  }, [entries.length, query]);

  React.useEffect(() => {
    const node = listRef.current?.querySelector<HTMLElement>(`[data-index="${cursor}"]`);
    node?.scrollIntoView({ block: "nearest" });
  }, [cursor]);

  function select(entry: Entry) {
    setOpen(false);

    if (entry.kind === "nav") {
      router.push(entry.href);
      return;
    }

    const href = safeHref(entry.website.url);
    if (!href) return;

    // Opening happens inside the user gesture so popup blockers allow it.
    window.open(href, "_blank", "noopener,noreferrer");
    void recordVisitAction(entry.website.id);
    router.refresh();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setCursor((c) => (entries.length === 0 ? 0 : (c + 1) % entries.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setCursor((c) => (entries.length === 0 ? 0 : (c - 1 + entries.length) % entries.length));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const entry = entries[cursor];
      if (entry) select(entry);
    }
  }

  return (
    <CommandPaletteContext.Provider value={{ open, setOpen }}>
      {children}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-[18%] max-w-xl translate-y-0 gap-0 p-0" hideClose>
          <DialogTitle className="sr-only">Search websites</DialogTitle>
          <div className="flex items-center gap-2.5 border-b border-border px-4">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Search by name, tag, category or address…"
              className="h-12 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/70"
              aria-label="Search websites"
            />
            <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[0.6rem] leading-none text-muted-foreground">
              ESC
            </kbd>
          </div>

          <div ref={listRef} className="max-h-[22rem] overflow-y-auto p-1.5">
            {entries.length === 0 ? (
              <p className="px-3 py-10 text-center text-sm text-muted-foreground">
                No websites match “{query}”.
              </p>
            ) : (
              <ul role="listbox" aria-label="Search results">
                {entries.map((entry, index) => {
                  const active = index === cursor;
                  if (entry.kind === "nav") {
                    const Icon = entry.icon;
                    return (
                      <li key={`nav-${entry.href}`} role="option" aria-selected={active}>
                        <button
                          type="button"
                          data-index={index}
                          onMouseEnter={() => setCursor(index)}
                          onClick={() => select(entry)}
                          className={cn(
                            "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                            active ? "bg-accent text-accent-foreground" : "text-muted-foreground",
                          )}
                        >
                          <Icon className="size-4 shrink-0" aria-hidden="true" />
                          <span className="flex-1 truncate">{entry.label}</span>
                          {active ? <CornerDownLeft className="size-3.5 opacity-60" aria-hidden="true" /> : null}
                        </button>
                      </li>
                    );
                  }

                  const website = entry.website;
                  return (
                    <li key={website.id} role="option" aria-selected={active}>
                      <button
                        type="button"
                        data-index={index}
                        onMouseEnter={() => setCursor(index)}
                        onClick={() => select(entry)}
                        className={cn(
                          "flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors",
                          active ? "bg-accent text-accent-foreground" : "text-foreground",
                        )}
                      >
                        <WebsiteIcon
                          website={{
                            name: website.name,
                            url: website.url,
                            icon: website.icon,
                            categoryColor: website.category?.color,
                          }}
                          size="sm"
                          iconMode={iconMode}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-medium">{website.name}</span>
                            {website.isFavorite ? <Star className="size-3 shrink-0 fill-amber-400 text-amber-400" aria-label="Favourite" /> : null}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {website.category?.name ?? "Uncategorised"}
                            {website.tags.length > 0 ? ` · ${website.tags.slice(0, 3).join(", ")}` : ""}
                          </span>
                        </span>
                        {active ? <CornerDownLeft className="size-3.5 shrink-0 opacity-50" aria-hidden="true" /> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/40 px-4 py-2 text-[0.68rem] text-muted-foreground">
            <span className="flex items-center gap-2">
              <kbd className="rounded border border-border bg-card px-1 py-0.5 font-mono">↑↓</kbd> navigate
              <kbd className="rounded border border-border bg-card px-1 py-0.5 font-mono">↵</kbd> open in new tab
            </span>
            <span className="tabular-nums">{entries.length} result{entries.length === 1 ? "" : "s"}</span>
          </div>
        </DialogContent>
      </Dialog>
    </CommandPaletteContext.Provider>
  );
}
