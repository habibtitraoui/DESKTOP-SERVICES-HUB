"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { Moon, Search, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setThemeAction } from "@/lib/actions/settings";
import { useCommandPalette } from "@/components/layout/command-palette";

const TITLES: { match: RegExp; title: string; hint: string }[] = [
  { match: /^\/dashboard/, title: "Dashboard", hint: "Everything you need, one click away" },
  { match: /^\/websites/, title: "All Websites", hint: "Browse, filter and manage every shortcut" },
  { match: /^\/categories/, title: "Categories", hint: "Organise the directory" },
  { match: /^\/favorites/, title: "Favourites", hint: "Your most-used shortcuts" },
  { match: /^\/recent/, title: "Recently Opened", hint: "Links opened through this dashboard" },
  { match: /^\/settings/, title: "Settings", hint: "Account, appearance and data" },
];

export function Topbar({
  pathname,
  onOpenSidebar,
  appName,
}: {
  pathname: string;
  onOpenSidebar: () => void;
  appName: string;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const router = useRouter();
  const { setOpen: setPaletteOpen } = useCommandPalette();

  const entry = TITLES.find((t) => t.match.test(pathname)) ?? {
    title: appName,
    hint: "",
  };

  function toggleTheme() {
    const next = resolvedTheme === "dark" ? "light" : "dark";
    setTheme(next);
    void setThemeAction(next);
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onOpenSidebar}
        aria-label="Open navigation"
      >
        <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      </Button>

      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[0.95rem] leading-tight font-semibold tracking-tight text-foreground">
          {entry.title}
        </h1>
        {entry.hint ? (
          <p className="hidden truncate text-xs text-muted-foreground sm:block">{entry.hint}</p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        className="group hidden h-9 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm text-muted-foreground shadow-xs transition-colors hover:border-foreground/20 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none md:flex md:w-64"
        aria-label="Search websites"
      >
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <span className="flex-1 truncate text-left">Search websites…</span>
        <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[0.6rem] leading-none text-muted-foreground">
          ⌘K
        </kbd>
      </button>

      <Button
        variant="ghost"
        size="icon"
        className="md:hidden"
        onClick={() => setPaletteOpen(true)}
        aria-label="Search websites"
      >
        <Search className="size-4.5" />
      </Button>

      <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle colour theme">
        {resolvedTheme === "dark" ? <Sun className="size-4.5" /> : <Moon className="size-4.5" />}
      </Button>
    </header>
  );
}
