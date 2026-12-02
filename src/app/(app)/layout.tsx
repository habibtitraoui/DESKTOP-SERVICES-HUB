import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { requireUser } from "@/lib/auth";
import { getStats, listCategories, listWebsites } from "@/lib/queries";
import { getSettings } from "@/lib/settings";

/**
 * Shell for every protected page. `requireUser()` redirects to /login when
 * there is no valid session, so nothing below renders for anonymous visitors.
 */
export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();

  const [settings, stats, categories, websites] = await Promise.all([
    getSettings(),
    getStats(),
    listCategories({ includeInactive: true }),
    listWebsites(),
  ]);

  return (
    <AppShell
      user={user}
      settings={settings}
      stats={stats}
      categories={categories}
      websites={websites}
    >
      {children}
    </AppShell>
  );
}
