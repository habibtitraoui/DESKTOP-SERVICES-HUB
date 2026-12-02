"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useTheme } from "next-themes";
import { Loader2, Monitor, Moon, PanelLeft, Rows3, Sun, SunMoon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { updateSettingsAction } from "@/lib/actions/settings";
import { DENSITY_OPTIONS, THEME_OPTIONS, type Density, type Settings, type ThemePreference } from "@/lib/preferences";
import { cn } from "@/lib/utils";

const THEME_ICONS: Record<ThemePreference, typeof Sun> = {
  light: Sun,
  dark: Moon,
  system: SunMoon,
};

export function AppearanceSection({ settings }: { settings: Settings }) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const [saving, setSaving] = React.useState<string | null>(null);

  async function save<K extends keyof Settings>(key: K, value: Settings[K], successMessage: string) {
    setSaving(key as string);
    const result = await updateSettingsAction({ [key]: value } as Partial<Settings>);
    setSaving(null);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(successMessage);
    if (key === "theme") setTheme(value as ThemePreference);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Theme */}
      <SettingCard
        icon={<SunMoon className="size-4" aria-hidden="true" />}
        title="Colour theme"
        description="Applies to the whole dashboard. System follows your operating system setting."
      >
        <div className="grid gap-2 sm:grid-cols-3">
          {THEME_OPTIONS.map((option) => {
            const Icon = THEME_ICONS[option.value];
            const active = settings.theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => save("theme", option.value, `Theme set to ${option.label.toLowerCase()}.`)}
                aria-pressed={active}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-foreground hover:border-foreground/25",
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {option.label}
                {saving === "theme" && active ? <Loader2 className="ml-auto size-3.5 animate-spin" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      </SettingCard>

      {/* Density */}
      <SettingCard
        icon={<Rows3 className="size-4" aria-hidden="true" />}
        title="Card density"
        description="How much space each website card takes on the grid."
      >
        <div className="grid gap-2 sm:grid-cols-2">
          {DENSITY_OPTIONS.map((option) => {
            const active = settings.cardDensity === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => save("cardDensity", option.value as Density, `Cards set to ${option.label.toLowerCase()}.`)}
                aria-pressed={active}
                className={cn(
                  "cursor-pointer rounded-lg border px-3 py-2.5 text-left transition-colors",
                  active ? "border-primary bg-primary/10" : "border-border bg-card hover:border-foreground/25",
                )}
              >
                <span className={cn("block text-sm font-medium", active ? "text-primary" : "text-foreground")}>
                  {option.label}
                </span>
                <span className="block text-xs text-muted-foreground">{option.hint}</span>
              </button>
            );
          })}
        </div>
      </SettingCard>

      {/* Toggles */}
      <SettingCard
        icon={<Monitor className="size-4" aria-hidden="true" />}
        title="Layout"
        description="Control what the dashboard shows and how navigation behaves."
      >
        <ul className="divide-y divide-border">
          <ToggleRow
            id="sidebarVisible"
            icon={<PanelLeft className="size-4" aria-hidden="true" />}
            title="Expand sidebar by default"
            description="When off, the sidebar starts collapsed to an icon rail on desktop."
            checked={settings.sidebarVisible}
            disabled={saving === "sidebarVisible"}
            onChange={(checked) => save("sidebarVisible", checked, checked ? "Sidebar will start expanded." : "Sidebar will start collapsed.")}
          />
          <ToggleRow
            id="showRecent"
            icon={<Monitor className="size-4" aria-hidden="true" />}
            title="Show recently opened on the dashboard"
            description="Hide this if you prefer a shorter dashboard."
            checked={settings.showRecent}
            disabled={saving === "showRecent"}
            onChange={(checked) => save("showRecent", checked, checked ? "Recently opened is visible." : "Recently opened is hidden.")}
          />
          <ToggleRow
            id="hideEmptyCategories"
            icon={<Monitor className="size-4" aria-hidden="true" />}
            title="Hide empty categories"
            description="Categories without any website are omitted from the dashboard overview."
            checked={settings.hideEmptyCategories}
            disabled={saving === "hideEmptyCategories"}
            onChange={(checked) =>
              save("hideEmptyCategories", checked, checked ? "Empty categories are hidden." : "Empty categories are shown.")
            }
          />
        </ul>
      </SettingCard>
    </div>
  );
}

export function SettingCard({
  icon,
  title,
  description,
  children,
  footer,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card shadow-card">
      <header className="flex items-center gap-2.5 border-b border-border px-5 py-4">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">{icon}</span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
        </div>
      </header>
      <div className="px-5 py-4">{children}</div>
      {footer ? <footer className="border-t border-border px-5 py-3">{footer}</footer> : null}
    </section>
  );
}

export function ToggleRow({
  id,
  icon,
  title,
  description,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  icon?: React.ReactNode;
  title: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <li className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <div className="flex min-w-0 items-start gap-2.5">
        {icon ? <span className="mt-0.5 shrink-0 text-muted-foreground">{icon}</span> : null}
        <div className="min-w-0">
          <label htmlFor={id} className="block text-sm font-medium text-foreground">
            {title}
          </label>
          {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
        </div>
      </div>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </li>
  );
}
