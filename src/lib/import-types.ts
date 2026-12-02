/** Shapes shared between the import server actions and the preview UI. */

export type ImportRowView = {
  name: string;
  url: string;
  description: string | null;
  category: string | null;
  tags: string[];
  isFavorite: boolean;
  isActive: boolean;
  customLabel: string | null;
  sortOrder: number | null;
};

export type ImportIssue = { row: number; message: string };

export type ImportSampleStatus = "new" | "duplicate" | "invalid";

export type ImportPreview = {
  format: "csv" | "json" | "backup";
  totalRows: number;
  ready: number;
  duplicates: number;
  invalid: number;
  issues: ImportIssue[];
  categoriesToCreate: string[];
  categoriesExisting: string[];
  sample: { name: string; url: string; category: string | null; status: ImportSampleStatus }[];
  payload: ImportRowView[];
};

export type RestorePreview = {
  format: "backup";
  valid: boolean;
  categoryCount: number;
  websiteCount: number;
  hasSettings: boolean;
  exportedAt: string | null;
  issues: string[];
  /** The normalised backup document, safe to hand back to the commit action. */
  payload: unknown;
};
