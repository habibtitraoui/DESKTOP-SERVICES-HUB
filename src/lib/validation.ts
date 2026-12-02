import { z } from "zod";
import { validateUrl } from "@/lib/url";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export const isUuid = (value: string) => UUID_RE.test(value);

/** Accepts "" (uncategorized) or a UUID. */
const optionalCategoryId = z
  .string()
  .refine((value) => value === "" || UUID_RE.test(value), { message: "Choose a valid category." })
  .default("");

// ---------------------------------------------------------------------------
// Authentication (§3)
// ---------------------------------------------------------------------------

// `z.preprocess` turns a missing field into "" so the user sees a helpful
// message instead of zod's type-level "expected string, received undefined".
const requiredText = (message: string) =>
  z.preprocess((value) => (typeof value === "string" ? value : ""), z.string().trim().min(1, message));

export const loginSchema = z.object({
  identifier: requiredText("Enter your username or email."),
  password: z.preprocess(
    (value) => (typeof value === "string" ? value : ""),
    z.string().min(1, "Enter your password."),
  ),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const setupSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters.")
    .max(64, "Username must be under 64 characters.")
    .regex(/^[a-zA-Z0-9._-]+$/, "Use letters, numbers, dots, dashes or underscores."),
  email: z.string().trim().min(1, "Email is required.").pipe(z.email("Enter a valid email address.")),
  password: passwordRules(),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match.",
  path: ["confirmPassword"],
});
export type SetupInput = z.infer<typeof setupSchema>;

function passwordRules() {
  return z
    .string()
    .min(10, "Use at least 10 characters.")
    .max(128, "Passwords are limited to 128 characters.")
    .regex(/[a-zA-Z]/, "Include at least one letter.")
    .regex(/[0-9]/, "Include at least one number.");
}

export const profileSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters.")
    .max(64)
    .regex(/^[a-zA-Z0-9._-]+$/, "Use letters, numbers, dots, dashes or underscores."),
  email: z.string().trim().min(1, "Email is required.").pipe(z.email("Enter a valid email address.")),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: passwordRules(),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });
export type PasswordChangeInput = z.infer<typeof passwordChangeSchema>;

// ---------------------------------------------------------------------------
// Websites (§5)
// ---------------------------------------------------------------------------

export const websiteSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Website name is required.")
    .max(190, "Keep the name under 190 characters."),
  url: z
    .string()
    .trim()
    .min(1, "Website URL is required.")
    .refine((value) => validateUrl(value).ok, {
      message: "Enter a valid http:// or https:// address (other protocols are not allowed).",
    }),
  description: z.string().trim().max(600, "Keep the description under 600 characters.").optional().or(z.literal("")),
  categoryId: optionalCategoryId,
  customLabel: z.string().trim().max(60, "Keep the label under 60 characters.").optional().or(z.literal("")),
  tags: z.string().trim().max(500, "Too many tags.").optional().or(z.literal("")),
  isFavorite: z.boolean(),
  isActive: z.boolean(),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});
export type WebsiteInput = z.infer<typeof websiteSchema>;

// ---------------------------------------------------------------------------
// Categories (§6)
// ---------------------------------------------------------------------------

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Category name is required.")
    .max(120, "Keep the name under 120 characters."),
  description: z.string().trim().max(300, "Keep the description under 300 characters.").optional().or(z.literal("")),
  icon: z.string().trim().max(64).optional().or(z.literal("")),
  color: z
    .string()
    .trim()
    .refine((value) => value === "" || HEX_RE.test(value), { message: "Use a hex colour like #0d9488." })
    .optional()
    .or(z.literal("")),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean(),
});
export type CategoryInput = z.infer<typeof categorySchema>;

// ---------------------------------------------------------------------------
// Settings (§12)
// ---------------------------------------------------------------------------

export const settingsSchema = z.object({
  appName: z.string().trim().min(1, "Application name is required.").max(60),
  dashboardTitle: z.string().trim().max(80).optional().or(z.literal("")),
  defaultCategory: optionalCategoryId,
  defaultSort: z.enum(["name", "created", "updated", "opens", "custom"]),
  theme: z.enum(["light", "dark", "system"]),
  cardDensity: z.enum(["comfortable", "compact"]),
  sidebarVisible: z.boolean(),
  showRecent: z.boolean(),
  hideEmptyCategories: z.boolean(),
  iconMode: z.enum(["favicon", "initials"]),
  historyRetentionDays: z.coerce.number().int().min(0).max(3650),
  historyMaxRecords: z.coerce.number().int().min(0).max(100000),
});
export type SettingsInput = z.infer<typeof settingsSchema>;

// ---------------------------------------------------------------------------
// Data import / restore (§12.4)
// ---------------------------------------------------------------------------

export const importRowSchema = z.object({
  name: z.string().trim().min(1).max(190),
  url: z.string().trim().min(1),
  description: z.string().trim().max(600).optional().nullable(),
  category: z.string().trim().max(120).optional().nullable(),
  tags: z.union([z.string(), z.array(z.string())]).optional().nullable(),
  isFavorite: z.boolean().optional().nullable(),
  isActive: z.boolean().optional().nullable(),
  customLabel: z.string().trim().max(60).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional().nullable(),
});
export type ImportRow = z.infer<typeof importRowSchema>;

export const backupSchemaV1 = z.object({
  app: z.literal("desktop-services-hub"),
  version: z.literal(1),
  exportedAt: z.string().optional(),
  settings: z.record(z.string(), z.string()).optional(),
  categories: z.array(
    z.object({
      name: z.string().trim().min(1).max(120),
      description: z.string().max(300).optional().nullable(),
      icon: z.string().max(64).optional().nullable(),
      color: z.string().max(9).optional().nullable(),
      sortOrder: z.coerce.number().int().optional().nullable(),
      isActive: z.boolean().optional().nullable(),
      websites: z.array(importRowSchema).optional(),
    }),
  ),
  websites: z.array(importRowSchema).optional(),
});
export type BackupFile = z.infer<typeof backupSchemaV1>;

/** Splits "France, Visa , appointment" into a clean, de-duplicated tag list. */
export function parseTags(input: string | string[] | null | undefined): string[] {
  if (!input) return [];
  const raw = Array.isArray(input) ? input : input.split(",");
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of raw) {
    const tag = part.trim().replace(/^#/, "").slice(0, 32);
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
    if (result.length >= 20) break;
  }

  return result;
}
