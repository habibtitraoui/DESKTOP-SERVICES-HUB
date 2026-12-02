import type { Metadata } from "next";
import { Activity, Database, Palette, SlidersHorizontal, UserRound } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listAuditLogs, listCategories } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { listSessions } from "@/lib/auth";
import { AccountSection } from "@/components/settings/account-section";
import { AppearanceSection } from "@/components/settings/appearance-section";
import { ApplicationSection } from "@/components/settings/application-section";
import { DataSection } from "@/components/settings/data-section";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Settings" };

const SECTIONS = [
  { id: "account", label: "Account", icon: UserRound },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "application", label: "Application", icon: SlidersHorizontal },
  { id: "data", label: "Data", icon: Database },
];

export default async function SettingsPage() {
  const user = await requireUser();

  const [settings, categories, sessions, audit] = await Promise.all([
    getSettings(),
    listCategories({ includeInactive: true }),
    listSessions(user.id),
    listAuditLogs(10),
  ]);

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">Settings</h2>
        <p className="text-sm text-muted-foreground">
          Account, appearance, application defaults and data management for this private installation.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
        {/* Section navigation */}
        <nav className="lg:sticky lg:top-24 lg:self-start" aria-label="Settings sections">
          <ul className="scrollbar-none flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
            {SECTIONS.map((section) => (
              <li key={section.id} className="shrink-0">
                <a
                  href={`#${section.id}`}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <section.icon className="size-4 shrink-0" aria-hidden="true" />
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-10">
          <section id="account" className="scroll-mt-24">
            <AccountSection user={user} sessions={sessions} />
          </section>

          <section id="appearance" className="scroll-mt-24">
            <AppearanceSection settings={settings} />
          </section>

          <section id="application" className="scroll-mt-24">
            <ApplicationSection settings={settings} categories={categories} />
          </section>

          <section id="data" className="scroll-mt-24">
            <DataSection />
          </section>

          {/* Recent activity from the audit log */}
          <section className="rounded-xl border border-border bg-card shadow-card">
            <header className="flex items-center gap-2.5 border-b border-border px-5 py-4">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Activity className="size-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-foreground">Recent activity</h3>
                <p className="text-xs text-muted-foreground">
                  Management actions recorded in the audit log (not link clicks).
                </p>
              </div>
            </header>

            {audit.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-muted-foreground">No management actions recorded yet.</p>
            ) : (
              <ul className="divide-y divide-border">
                {audit.map((entry) => (
                  <li key={entry.id} className="flex items-center gap-3 px-5 py-2.5">
                    <code className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[0.68rem] text-foreground">
                      {entry.action}
                    </code>
                    <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                      {entry.entityType ? `${entry.entityType}${entry.entityId ? ` · ${entry.entityId.slice(0, 8)}` : ""}` : "—"}
                    </span>
                    <span className="shrink-0 text-[0.68rem] text-muted-foreground/80">{timeAgo(entry.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
