"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/form";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { History, Image as ImageIcon, LayoutDashboard, Loader2, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SettingCard } from "@/components/settings/appearance-section";
import { updateSettingsAction } from "@/lib/actions/settings";
import { SORT_OPTIONS, type IconMode, type Settings, type SortKey } from "@/lib/preferences";
import { settingsSchema, type SettingsInput } from "@/lib/validation";
import { cn } from "@/lib/utils";
import type { CategoryDto } from "@/lib/queries";

export function ApplicationSection({
  settings,
  categories,
}: {
  settings: Settings;
  categories: CategoryDto[];
}) {
  const router = useRouter();
  const [saving, setSaving] = React.useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isDirty },
  } = useForm<SettingsInput>({
    resolver: zodFormResolver<SettingsInput>(settingsSchema),
    defaultValues: {
      appName: settings.appName,
      dashboardTitle: settings.dashboardTitle,
      defaultCategory: settings.defaultCategory,
      defaultSort: settings.defaultSort,
      theme: settings.theme,
      cardDensity: settings.cardDensity,
      sidebarVisible: settings.sidebarVisible,
      showRecent: settings.showRecent,
      hideEmptyCategories: settings.hideEmptyCategories,
      iconMode: settings.iconMode,
      historyRetentionDays: settings.historyRetentionDays,
      historyMaxRecords: settings.historyMaxRecords,
    },
  });

  const iconMode = watch("iconMode");
  const defaultCategory = watch("defaultCategory");
  const defaultSort = watch("defaultSort");

  async function onSubmit(values: SettingsInput) {
    setSaving(true);
    const result = await updateSettingsAction(values);
    setSaving(false);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    toast.success(result.message);
    reset(values);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      {/* Identity */}
      <SettingCard
        icon={<LayoutDashboard className="size-4" aria-hidden="true" />}
        title="Branding"
        description="Shown in the sidebar, browser tab and page headers."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="appName">Application name</Label>
            <Input id="appName" maxLength={60} aria-invalid={!!errors.appName} {...register("appName")} />
            {errors.appName ? <p className="text-xs text-destructive">{errors.appName.message}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dashboardTitle">Dashboard title</Label>
            <Input id="dashboardTitle" maxLength={80} placeholder="Control centre" {...register("dashboardTitle")} />
          </div>
        </div>
      </SettingCard>

      {/* Defaults */}
      <SettingCard
        icon={<SlidersHorizontal className="size-4" aria-hidden="true" />}
        title="Dashboard defaults"
        description="Applied when the directory is opened and when new pages load."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="defaultCategory">Default category</Label>
            <Select
              value={defaultCategory || "all"}
              onValueChange={(value) => setValue("defaultCategory", value === "all" ? "" : value)}
            >
              <SelectTrigger id="defaultCategory">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All websites</SelectItem>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="defaultSort">Default sorting</Label>
            <Select value={defaultSort} onValueChange={(value) => setValue("defaultSort", value as SortKey)}>
              <SelectTrigger id="defaultSort">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </SettingCard>

      {/* Icons */}
      <SettingCard
        icon={<ImageIcon className="size-4" aria-hidden="true" />}
        title="Website icons"
        description="How cards without a custom icon are rendered."
      >
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              {
                value: "favicon",
                title: "Favicon, then initials",
                hint: "Asks the website itself for /favicon.ico. No third-party favicon service is used, and nothing is fetched by the server. Falls back to generated initials if unavailable.",
              },
              {
                value: "initials",
                title: "Generated initials only",
                hint: "Always renders a deterministic gradient tile from the website name. Works fully offline.",
              },
            ] as const
          ).map((option) => {
            const active = iconMode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setValue("iconMode", option.value as IconMode, { shouldDirty: true })}
                aria-pressed={active}
                className={cn(
                  "cursor-pointer rounded-lg border px-3 py-2.5 text-left transition-colors",
                  active ? "border-primary bg-primary/10" : "border-border bg-card hover:border-foreground/25",
                )}
              >
                <span className={cn("block text-sm font-medium", active ? "text-primary" : "text-foreground")}>
                  {option.title}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{option.hint}</span>
              </button>
            );
          })}
        </div>
      </SettingCard>

      {/* History */}
      <SettingCard
        icon={<History className="size-4" aria-hidden="true" />}
        title="Opening history"
        description="Older records are trimmed automatically when you open a shortcut."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="historyRetentionDays">Keep for (days)</Label>
            <Input
              id="historyRetentionDays"
              type="number"
              min={0}
              max={3650}
              aria-invalid={!!errors.historyRetentionDays}
              {...register("historyRetentionDays")}
            />
            <p className="text-xs text-muted-foreground">0 keeps history indefinitely.</p>
            {errors.historyRetentionDays ? (
              <p className="text-xs text-destructive">{errors.historyRetentionDays.message}</p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="historyMaxRecords">Maximum records</Label>
            <Input
              id="historyMaxRecords"
              type="number"
              min={0}
              max={100000}
              aria-invalid={!!errors.historyMaxRecords}
              {...register("historyMaxRecords")}
            />
            <p className="text-xs text-muted-foreground">0 keeps every record.</p>
            {errors.historyMaxRecords ? (
              <p className="text-xs text-destructive">{errors.historyMaxRecords.message}</p>
            ) : null}
          </div>
        </div>
      </SettingCard>

      <div className="flex justify-end">
        <Button type="submit" disabled={saving || !isDirty}>
          {saving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {saving ? "Saving…" : "Save application settings"}
        </Button>
      </div>
    </form>
  );
}
