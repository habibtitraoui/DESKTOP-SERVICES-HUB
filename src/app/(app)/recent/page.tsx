import type { Metadata } from "next";
import { BarChart3, Clock, History } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getMostOpened, listRecentVisits } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { formatDateTime, pluralise } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";
import { RecentRow } from "@/components/dashboard/parts";
import { ClearHistoryButton } from "@/components/recent/clear-history-button";
import { WebsiteIcon } from "@/components/shared/website-icon";

export const metadata: Metadata = { title: "Recently Opened" };

export default async function RecentPage() {
  await requireUser();

  const [settings, recent, mostOpened] = await Promise.all([
    getSettings(),
    listRecentVisits(40),
    getMostOpened(8),
  ]);

  const latest = recent[0]?.openedAt ?? null;
  const retention =
    settings.historyRetentionDays > 0
      ? `History is kept for ${settings.historyRetentionDays} days`
      : "History is kept indefinitely";
  const cap =
    settings.historyMaxRecords > 0
      ? ` and trimmed to the most recent ${settings.historyMaxRecords} opens`
      : "";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">Recently Opened</h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Links opened through this dashboard, most recent first. The hub can count its own clicks but cannot see
            when an external site finishes loading or when you close its tab — so this is a record of what you opened
            here, not verified browsing activity.
          </p>
        </div>
        <ClearHistoryButton disabled={recent.length === 0} />
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        {/* Timeline */}
        <section className="rounded-xl border border-border bg-card shadow-card">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Clock className="size-4 text-muted-foreground" aria-hidden="true" />
              Opening history
            </h3>
            <span className="text-[0.7rem] text-muted-foreground">
              {pluralise(recent.length, "website")} · {retention}
              {cap}
            </span>
          </div>

          <div className="p-2">
            {recent.length === 0 ? (
              <EmptyState
                className="border-0 bg-transparent py-10"
                icon={<History />}
                title="Nothing opened yet"
                description="Open a shortcut from the dashboard and it will show up here."
              />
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
        </section>

        {/* Most frequently opened */}
        <section className="space-y-4">
          <div className="rounded-xl border border-border bg-card shadow-card">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <BarChart3 className="size-4 text-muted-foreground" aria-hidden="true" />
                Most frequently opened
              </h3>
            </div>
            <div className="p-3">
              {mostOpened.length === 0 ? (
                <p className="px-2 py-8 text-center text-xs text-muted-foreground">
                  No opening counts recorded yet.
                </p>
              ) : (
                <ul className="space-y-1">
                  {mostOpened.map((website, index) => {
                    const max = mostOpened[0]?.openCount || 1;
                    const width = Math.max(6, Math.round((website.openCount / max) * 100));
                    return (
                      <li key={website.id} className="rounded-lg px-2 py-1.5">
                        <div className="flex items-center gap-2.5">
                          <span className="w-3 shrink-0 text-[0.68rem] tabular-nums text-muted-foreground">
                            {index + 1}
                          </span>
                          <WebsiteIcon
                            website={{
                              name: website.name,
                              url: website.url,
                              icon: website.icon,
                              categoryColor: website.category?.color,
                            }}
                            size="xs"
                            iconMode={settings.iconMode}
                          />
                          <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
                            {website.name}
                          </span>
                          <span className="shrink-0 text-[0.68rem] tabular-nums text-muted-foreground">
                            {website.openCount}×
                          </span>
                        </div>
                        <div className="mt-1.5 ml-5 h-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary/70"
                            style={{ width: `${width}%` }}
                            aria-hidden="true"
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/30 p-4">
            <h3 className="text-xs font-semibold tracking-wide text-foreground uppercase">Session details</h3>
            <dl className="mt-2.5 space-y-1.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Last shortcut opened</dt>
                <dd className="font-medium text-foreground">
                  {latest ? formatDateTime(latest) : "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Distinct websites opened</dt>
                <dd className="font-medium text-foreground tabular-nums">{recent.length}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Retention</dt>
                <dd className="font-medium text-foreground">
                  {settings.historyRetentionDays > 0 ? `${settings.historyRetentionDays} days` : "Indefinite"}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </div>
    </div>
  );
}
