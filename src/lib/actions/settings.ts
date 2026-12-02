"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getSettings, saveSettings, type Settings } from "@/lib/settings";
import { settingsSchema } from "@/lib/validation";
import { fail, fieldErrorsOf, ok, type ActionResult } from "@/lib/action-result";

/** Persists any subset of the dashboard preferences (§12.2, §12.3). */
export async function updateSettingsAction(payload: unknown): Promise<ActionResult> {
  await requireUser();

  const current = await getSettings();
  const merged = { ...current, ...(typeof payload === "object" && payload !== null ? payload : {}) };
  const parsed = settingsSchema.safeParse(merged);

  if (!parsed.success) {
    return fail("Check the highlighted fields.", fieldErrorsOf(parsed.error));
  }

  const patch: Partial<Settings> = parsed.data;
  await saveSettings(patch);
  await logAudit("settings.update", "admin_setting", null, { keys: Object.keys(patch) });

  revalidatePath("/", "layout");
  return ok("Settings saved.");
}

/** Quick theme toggle used by the header switch (§12.2 appearance). */
export async function setThemeAction(theme: "light" | "dark" | "system"): Promise<ActionResult> {
  await requireUser();
  if (theme !== "light" && theme !== "dark" && theme !== "system") return fail("Unknown theme.");

  await saveSettings({ theme });
  await logAudit("settings.update", "admin_setting", null, { theme });
  revalidatePath("/", "layout");
  return ok();
}
