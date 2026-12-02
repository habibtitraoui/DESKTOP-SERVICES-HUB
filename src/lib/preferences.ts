/**
 * Dashboard preference constants and types.
 *
 * Deliberately free of any database or Node imports so client components can
 * import it safely. The persistence layer lives in `@/lib/settings`.
 */

export type SortKey = "name" | "created" | "updated" | "opens" | "custom";
export type ThemePreference = "light" | "dark" | "system";
export type Density = "comfortable" | "compact";
export type IconMode = "favicon" | "initials";

export const SORT_OPTIONS: { value: SortKey; label: string; hint: string }[] = [
  { value: "name", label: "Alphabetical", hint: "A → Z" },
  { value: "created", label: "Recently added", hint: "Newest first" },
  { value: "updated", label: "Recently updated", hint: "Latest edits first" },
  { value: "opens", label: "Most frequently opened", hint: "Busiest shortcuts first" },
  { value: "custom", label: "Custom order", hint: "Manual display order" },
];

export const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export const DENSITY_OPTIONS: { value: Density; label: string; hint: string }[] = [
  { value: "comfortable", label: "Comfortable", hint: "Roomy cards, larger icons" },
  { value: "compact", label: "Compact", hint: "Denser grid, more per screen" },
];

export type Settings = {
  appName: string;
  dashboardTitle: string;
  defaultCategory: string;
  defaultSort: SortKey;
  theme: ThemePreference;
  cardDensity: Density;
  sidebarVisible: boolean;
  showRecent: boolean;
  hideEmptyCategories: boolean;
  iconMode: IconMode;
  /** 0 = keep opening history forever. */
  historyRetentionDays: number;
  /** Oldest visit records are trimmed beyond this count. */
  historyMaxRecords: number;
};

export const DEFAULT_SETTINGS: Settings = {
  appName: "Desktop Services Hub",
  dashboardTitle: "Control centre",
  defaultCategory: "",
  defaultSort: "custom",
  theme: "system",
  cardDensity: "comfortable",
  sidebarVisible: true,
  showRecent: true,
  hideEmptyCategories: false,
  iconMode: "favicon",
  historyRetentionDays: 90,
  historyMaxRecords: 1000,
};

const SORT_KEYS: readonly string[] = ["name", "created", "updated", "opens", "custom"];

/** Coerces a stored string back into the typed shape, falling back to the default. */
export function coerceSetting(key: keyof Settings, raw: string): Settings[keyof Settings] {
  const fallback = DEFAULT_SETTINGS[key];
  switch (key) {
    case "defaultSort":
      return SORT_KEYS.includes(raw) ? (raw as SortKey) : fallback;
    case "theme":
      return raw === "light" || raw === "dark" || raw === "system"
        ? (raw as ThemePreference)
        : fallback;
    case "cardDensity":
      return raw === "compact" ? "compact" : "comfortable";
    case "iconMode":
      return raw === "initials" ? "initials" : "favicon";
    case "sidebarVisible":
    case "showRecent":
    case "hideEmptyCategories":
      return raw === "true";
    case "historyRetentionDays":
    case "historyMaxRecords": {
      const n = Number.parseInt(raw, 10);
      return Number.isFinite(n) && n >= 0 ? n : (fallback as number);
    }
    default:
      return raw.length > 0 ? raw : (fallback as string);
  }
}

/** Converts a loosely typed settings map (e.g. from a backup) into typed values. */
export function normaliseSettingsMap(source: Record<string, unknown>): Partial<Settings> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source)) {
    if (!(key in DEFAULT_SETTINGS)) continue;
    const fallback = DEFAULT_SETTINGS[key as keyof Settings];
    if (typeof fallback === "boolean") result[key] = String(value) === "true";
    else if (typeof fallback === "number") {
      const n = Number(value);
      result[key] = Number.isFinite(n) ? n : fallback;
    } else result[key] = String(value);
  }
  return result as Partial<Settings>;
}
