"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { CommandPaletteProvider } from "@/components/layout/command-palette";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/lib/auth";
import type { CategoryDto, StatsDto, WebsiteDto } from "@/lib/queries";
import type { Settings } from "@/lib/settings";

export function AppShell({
  user,
  settings,
  stats,
  categories,
  websites,
  children,
}: {
  user: SessionUser;
  settings: Settings;
  stats: StatsDto;
  categories: CategoryDto[];
  websites: WebsiteDto[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(!settings.sidebarVisible);

  // Close the mobile drawer whenever the route changes.
  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <CommandPaletteProvider websites={websites} iconMode={settings.iconMode}>
      <div className="min-h-dvh bg-background">
        <Sidebar
          user={user}
          appName={settings.appName}
          counts={{
            websites: stats.totalWebsites,
            categories: stats.totalCategories,
            favorites: stats.favoriteCount,
            recent: stats.totalOpens,
          }}
          categories={categories}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((value) => !value)}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <div
          className={cn(
            "flex min-h-dvh min-w-0 flex-col transition-[padding] duration-200",
            collapsed ? "lg:pl-[4.75rem]" : "lg:pl-[15.5rem]",
          )}
        >
          <Topbar pathname={pathname} onOpenSidebar={() => setMobileOpen(true)} appName={settings.appName} />
          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto w-full max-w-[86rem]">{children}</div>
          </main>
          <footer className="px-4 pb-6 sm:px-6 lg:px-8">
            <p className="mx-auto w-full max-w-[86rem] text-[0.68rem] text-muted-foreground/70">
              {settings.appName} — a private shortcut directory. Links open the external websites
              directly; this dashboard never stores their passwords or automates their services.
            </p>
          </footer>
        </div>
      </div>
    </CommandPaletteProvider>
  );
}
