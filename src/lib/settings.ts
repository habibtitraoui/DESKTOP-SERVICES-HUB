import { cache } from "react";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { adminSettings } from "@/db/schema";
import {
  DEFAULT_SETTINGS,
  coerceSetting,
  type Settings,
} from "@/lib/preferences";

/**
 * Settings persistence. The pure constants and types live in
 * `@/lib/preferences` so client components never pull in the database.
 */
export * from "@/lib/preferences";

/**
 * Per-request memoised read of every stored setting, merged over the defaults.
 * Falls back to the defaults if the database is unreachable so the UI still
 * renders.
 */
export const getSettings = cache(async (): Promise<Settings> => {
  const result = { ...DEFAULT_SETTINGS };

  try {
    const db = await getDb();
    const rows = await db.select().from(adminSettings);
    for (const row of rows) {
      if (row.settingKey in DEFAULT_SETTINGS) {
        (result as Record<string, unknown>)[row.settingKey] = coerceSetting(
          row.settingKey as keyof Settings,
          row.settingValue,
        );
      }
    }
  } catch {
    /* defaults are already in place */
  }

  return result;
});

/** Persists only the keys that changed. */
export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  const db = await getDb();
  const entries = Object.entries(patch) as [keyof Settings, unknown][];

  for (const [key, value] of entries) {
    const settingValue = typeof value === "string" ? value : String(value);
    await db
      .insert(adminSettings)
      .values({ settingKey: key, settingValue })
      .onConflictDoUpdate({
        target: adminSettings.settingKey,
        set: { settingValue, updatedAt: sql`now()` },
      });
  }
}
