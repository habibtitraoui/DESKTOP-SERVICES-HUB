"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  FolderOpen,
  Globe,
  History,
  LayoutDashboard,
  Settings as SettingsIcon,
  Star,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CategoryGlyph } from "@/components/shared/category-icon";
import { UserMenu } from "@/components/layout/user-menu";
import type { SessionUser } from "@/lib/auth";
import type { CategoryDto } from "@/lib/queries";

export type NavCounts = {
  websites: number;
  categories: number;
  favorites: number;
  recent: number;
};

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  count?: keyof NavCounts;
};

const PRIMARY_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/websites", label: "All Websites", icon: Globe, count: "websites" },
  { href: "/categories", label: "Categories", icon: FolderOpen, count: "categories" },
  { href: "/favorites", label: "Favourites", icon: Star, count: "favorites" },
  { href: "/recent", label: "Recently Opened", icon: History, count: "recent" },
];

const SECONDARY_NAV: NavItem[] = [{ href: "/settings", label: "Settings", icon: SettingsIcon }];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({
  user,
  appName,
  counts,
  categories,
  collapsed,
  onToggleCollapse,
  onNavigate,
  mobileOpen,
  onCloseMobile,
}: {
  user: SessionUser;
  appName: string;
  counts: NavCounts;
  categories: CategoryDto[];
  collapsed: boolean;
  onToggleCollapse: () => void;
  onNavigate?: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();

  return (
    <>
      {/* Mobile scrim */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[2px] transition-opacity lg:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onCloseMobile}
        aria-hidden="true"
      />

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width,transform] duration-200 ease-out",
          "w-[15.5rem] lg:translate-x-0",
          collapsed ? "lg:w-[4.75rem]" : "lg:w-[15.5rem]",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
        aria-label="Primary"
      >
        {/* Brand */}
        <div className={cn("flex h-16 items-center gap-2.5 border-b border-sidebar-border px-4", collapsed && "lg:justify-center lg:px-0")}>
          <Link href="/dashboard" onClick={onNavigate} className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-teal-400 to-teal-600 text-slate-950 shadow-sm">
              <svg viewBox="0 0 24 24" fill="none" className="size-4.5" aria-hidden="true">
                <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" fill="currentColor" opacity="0.95" />
                <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" fill="currentColor" opacity="0.45" />
                <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" fill="currentColor" opacity="0.45" />
                <rect x="13.5" y="13.5" width="7" height="7" rx="1.8" fill="currentColor" opacity="0.95" />
              </svg>
            </span>
            <span className={cn("min-w-0", collapsed && "lg:hidden")}>
              <span className="block truncate text-[0.82rem] leading-tight font-semibold text-sidebar-strong">
                {appName}
              </span>
              <span className="block text-[0.65rem] leading-tight tracking-wide text-sidebar-foreground/70 uppercase">
                Private directory
              </span>
            </span>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-3">
          <ul className="space-y-0.5">
            {PRIMARY_NAV.map((item) => {
              const active = isActive(pathname, item.href);
              const count = item.count ? counts[item.count] : undefined;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.82rem] font-medium transition-colors",
                      collapsed && "lg:justify-center lg:px-0",
                      active
                        ? "bg-sidebar-accent text-sidebar-strong"
                        : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-strong",
                    )}
                  >
                    {active && (
                      <span className="absolute top-1/2 left-0 h-4 w-0.5 -translate-y-1/2 rounded-r-full bg-sidebar-primary" />
                    )}
                    <item.icon
                      className={cn(
                        "size-4 shrink-0 transition-colors",
                        active ? "text-sidebar-primary" : "text-sidebar-foreground/80 group-hover:text-sidebar-strong",
                      )}
                      aria-hidden="true"
                    />
                    <span className={cn("min-w-0 flex-1 truncate", collapsed && "lg:hidden")}>{item.label}</span>
                    {count !== undefined && (
                      <span
                        className={cn(
                          "rounded-md px-1.5 py-0.5 text-[0.65rem] leading-none font-semibold tabular-nums",
                          active ? "bg-sidebar-primary/15 text-sidebar-primary" : "bg-white/5 text-sidebar-foreground/70",
                          collapsed && "lg:absolute lg:top-1 lg:right-1 lg:px-1 lg:bg-sidebar-primary/20",
                        )}
                      >
                        {count}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Category shortcuts */}
          {categories.length > 0 && (
            <div className="mt-5">
              <p
                className={cn(
                  "mb-1.5 px-2.5 text-[0.62rem] font-semibold tracking-[0.12em] text-sidebar-foreground/50 uppercase",
                  collapsed && "lg:hidden",
                )}
              >
                Categories
              </p>
              <ul className="space-y-0.5">
                {categories.slice(0, 9).map((category) => {
                  const href = `/websites?category=${category.id}`;
                  const active = pathname === "/websites" && false;
                  return (
                    <li key={category.id}>
                      <Link
                        href={href}
                        onClick={onNavigate}
                        title={collapsed ? category.name : undefined}
                        className={cn(
                          "group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[0.8rem] text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-strong",
                          collapsed && "lg:justify-center lg:px-0",
                          active && "bg-sidebar-accent text-sidebar-strong",
                        )}
                      >
                        <span
                          className="flex size-5 shrink-0 items-center justify-center rounded-md"
                          style={{ backgroundColor: category.color ? `${category.color}22` : "rgba(255,255,255,0.06)" }}
                        >
                          <CategoryGlyph
                            name={category.icon}
                            className="size-3"
                            fallback={Globe}
                          />
                        </span>
                        <span className={cn("min-w-0 flex-1 truncate", collapsed && "lg:hidden")}>
                          {category.name}
                        </span>
                        <span className={cn("text-[0.65rem] tabular-nums text-sidebar-foreground/45", collapsed && "lg:hidden")}>
                          {category.websiteCount}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </nav>

        {/* Footer */}
        <div className="border-t border-sidebar-border p-2.5">
          <ul className="space-y-0.5">
            {SECONDARY_NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.82rem] font-medium transition-colors",
                      collapsed && "lg:justify-center lg:px-0",
                      active
                        ? "bg-sidebar-accent text-sidebar-strong"
                        : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-strong",
                    )}
                  >
                    <item.icon className="size-4 shrink-0 opacity-80" aria-hidden="true" />
                    <span className={cn("min-w-0 flex-1 truncate", collapsed && "lg:hidden")}>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>

          <div
            className={cn(
              "mt-2 flex items-center gap-2 rounded-lg px-1.5 py-1.5",
              collapsed && "lg:justify-center lg:px-0",
            )}
          >
            <UserMenu user={user} align="start" />
            <div className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}>
              <p className="truncate text-[0.78rem] leading-tight font-medium text-sidebar-strong">
                {user.username}
              </p>
              <p className="truncate text-[0.68rem] leading-tight text-sidebar-foreground/60">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={onToggleCollapse}
              className={cn(
                "hidden size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-strong lg:flex",
              )}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden="true">
                <path
                  d="M14 6l-6 6 6 6"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={cn("transition-transform", collapsed && "rotate-180")}
                />
              </svg>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

