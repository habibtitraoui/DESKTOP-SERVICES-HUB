"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Archive,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  FolderTree,
  Loader2,
  TriangleAlert,
  Upload,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SettingCard, ToggleRow } from "@/components/settings/appearance-section";
import {
  commitImportAction,
  previewImportAction,
  previewRestoreAction,
  restoreBackupAction,
} from "@/lib/actions/data";
import { cn } from "@/lib/utils";
import type { ImportPreview, RestorePreview } from "@/lib/import-types";

const EXPORTS = [
  {
    format: "csv",
    title: "Website links (CSV)",
    hint: "Opens in Excel, Numbers or LibreOffice",
    icon: FileSpreadsheet,
  },
  {
    format: "json",
    title: "Website links (JSON)",
    hint: "Machine-readable list of every shortcut",
    icon: FileJson,
  },
  {
    format: "categories",
    title: "Categories (CSV)",
    hint: "Category names, colours, icons and link counts",
    icon: FolderTree,
  },
  {
    format: "backup",
    title: "Complete backup (JSON)",
    hint: "Categories, links, tags, order and settings",
    icon: Archive,
  },
];

export function DataSection() {
  const router = useRouter();

  const fileRef = React.useRef<HTMLInputElement>(null);
  const backupRef = React.useRef<HTMLInputElement>(null);

  const [importPreview, setImportPreview] = React.useState<ImportPreview | null>(null);
  const [restorePreview, setRestorePreview] = React.useState<RestorePreview | null>(null);
  const [importName, setImportName] = React.useState<string>("");
  const [restoreName, setRestoreName] = React.useState<string>("");
  const [busy, setBusy] = React.useState<"import" | "restore" | null>(null);
  const [replaceMode, setReplaceMode] = React.useState<"merge" | "replace">("merge");

  async function handleImportFile(file: File | undefined) {
    if (!file) return;
    setBusy("import");
    setImportName(file.name);
    const text = await file.text();
    const result = await previewImportAction(text);
    setBusy(null);

    if (!result.ok) {
      toast.error(result.error);
      setImportPreview(null);
      return;
    }
    setImportPreview(result.data ?? null);
  }

  async function handleBackupFile(file: File | undefined) {
    if (!file) return;
    setBusy("restore");
    setRestoreName(file.name);
    const text = await file.text();
    const result = await previewRestoreAction(text);
    setBusy(null);

    if (!result.ok) {
      toast.error(result.error);
      setRestorePreview(null);
      return;
    }
    setRestorePreview(result.data ?? null);
  }

  async function confirmImport() {
    if (!importPreview) return;
    setBusy("import");
    const result = await commitImportAction(importPreview.payload);
    setBusy(null);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(result.message);
    setImportPreview(null);
    setImportName("");
    if (fileRef.current) fileRef.current.value = "";
    router.refresh();
  }

  async function confirmRestore() {
    if (!restorePreview) return;
    setBusy("restore");
    const result = await restoreBackupAction(restorePreview.payload, replaceMode);
    setBusy(null);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(result.message);
    setRestorePreview(null);
    setRestoreName("");
    if (backupRef.current) backupRef.current.value = "";
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Export */}
      <SettingCard
        icon={<Download className="size-4" aria-hidden="true" />}
        title="Export"
        description="Download your directory in the format you need. Exports contain links and labels only — never passwords or session data."
      >
        <div className="grid gap-2 sm:grid-cols-2">
          {EXPORTS.map((item) => (
            <a
              key={item.format}
              href={`/api/export?format=${item.format}`}
              className="group flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 transition-colors hover:border-primary/40 hover:bg-primary/5"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <item.icon className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-foreground">{item.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{item.hint}</span>
              </span>
              <Download
                className="size-4 shrink-0 text-muted-foreground/50 transition-colors group-hover:text-primary"
                aria-hidden="true"
              />
            </a>
          ))}
        </div>
      </SettingCard>

      {/* Import */}
      <SettingCard
        icon={<Upload className="size-4" aria-hidden="true" />}
        title="Import links"
        description="CSV or JSON. Column names are matched case-insensitively: name, url, description, category, tags, is_favorite, is_active, sort_order."
      >
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.json,text/csv,application/json,text/plain"
          className="sr-only"
          id="import-file"
          onChange={(event) => handleImportFile(event.target.files?.[0])}
        />

        <label
          htmlFor="import-file"
          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/25 px-6 py-8 text-center transition-colors hover:border-primary/50 hover:bg-primary/5"
        >
          {busy === "import" ? (
            <Loader2 className="size-5 animate-spin text-primary" aria-hidden="true" />
          ) : (
            <Upload className="size-5 text-muted-foreground" aria-hidden="true" />
          )}
          <span className="text-sm font-medium text-foreground">
            {importName || "Choose a CSV or JSON file"}
          </span>
          <span className="text-xs text-muted-foreground">
            Nothing is written until you review the preview and confirm.
          </span>
        </label>

        {importPreview ? <ImportSummary preview={importPreview} onConfirm={confirmImport} busy={busy === "import"} onCancel={() => { setImportPreview(null); setImportName(""); if (fileRef.current) fileRef.current.value = ""; }} /> : null}
      </SettingCard>

      {/* Restore */}
      <SettingCard
        icon={<Archive className="size-4" aria-hidden="true" />}
        title="Restore a backup"
        description="Restores a complete backup produced by this application. The file is validated before anything is written."
      >
        <input
          ref={backupRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          id="backup-file"
          onChange={(event) => handleBackupFile(event.target.files?.[0])}
        />

        <label
          htmlFor="backup-file"
          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/25 px-6 py-8 text-center transition-colors hover:border-primary/50 hover:bg-primary/5"
        >
          {busy === "restore" ? (
            <Loader2 className="size-5 animate-spin text-primary" aria-hidden="true" />
          ) : (
            <Archive className="size-5 text-muted-foreground" aria-hidden="true" />
          )}
          <span className="text-sm font-medium text-foreground">{restoreName || "Choose a backup file"}</span>
          <span className="text-xs text-muted-foreground">Restore preserves categories, links, tags and ordering.</span>
        </label>

        {restorePreview ? (
          <div className="mt-4 space-y-3 rounded-lg border border-border bg-card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">Valid backup</Badge>
              {restorePreview.exportedAt ? (
                <span className="text-xs text-muted-foreground">
                  exported {new Date(restorePreview.exportedAt).toLocaleString()}
                </span>
              ) : null}
            </div>

            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-muted/50 px-3 py-2">
                <dt className="text-[0.65rem] tracking-wide text-muted-foreground uppercase">Categories</dt>
                <dd className="text-lg font-semibold text-foreground tabular-nums">{restorePreview.categoryCount}</dd>
              </div>
              <div className="rounded-lg bg-muted/50 px-3 py-2">
                <dt className="text-[0.65rem] tracking-wide text-muted-foreground uppercase">Websites</dt>
                <dd className="text-lg font-semibold text-foreground tabular-nums">{restorePreview.websiteCount}</dd>
              </div>
              <div className="rounded-lg bg-muted/50 px-3 py-2">
                <dt className="text-[0.65rem] tracking-wide text-muted-foreground uppercase">Settings</dt>
                <dd className="text-lg font-semibold text-foreground">
                  {restorePreview.hasSettings ? "included" : "—"}
                </dd>
              </div>
            </dl>

            <div className="space-y-2">
              <p className="text-xs font-medium text-foreground">How should existing data be treated?</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {(
                  [
                    {
                      value: "merge",
                      title: "Merge",
                      hint: "Keep current links; add anything missing from the backup.",
                    },
                    {
                      value: "replace",
                      title: "Replace everything",
                      hint: "Delete the current directory first, then restore the backup exactly.",
                    },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setReplaceMode(option.value)}
                    aria-pressed={replaceMode === option.value}
                    className={cn(
                      "cursor-pointer rounded-lg border px-3 py-2.5 text-left transition-colors",
                      replaceMode === option.value
                        ? "border-primary bg-primary/10"
                        : "border-border bg-card hover:border-foreground/25",
                    )}
                  >
                    <span
                      className={cn(
                        "block text-sm font-medium",
                        replaceMode === option.value ? "text-primary" : "text-foreground",
                      )}
                    >
                      {option.title}
                    </span>
                    <span className="block text-xs text-muted-foreground">{option.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setRestorePreview(null);
                  setRestoreName("");
                  if (backupRef.current) backupRef.current.value = "";
                }}
                disabled={busy === "restore"}
              >
                Cancel
              </Button>
              <Button size="sm" onClick={confirmRestore} disabled={busy === "restore"}>
                {busy === "restore" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                {busy === "restore" ? "Restoring…" : "Restore backup"}
              </Button>
            </div>
          </div>
        ) : null}
      </SettingCard>
    </div>
  );
}

function ImportSummary({
  preview,
  onConfirm,
  onCancel,
  busy,
}: {
  preview: ImportPreview;
  onConfirm: () => void;
  onCancel: () => void;
  busy: boolean;
}) {
  return (
    <div className="mt-4 space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{preview.format.toUpperCase()}</Badge>
        <span className="text-xs text-muted-foreground">
          {preview.totalRows} row{preview.totalRows === 1 ? "" : "s"} read
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryStat label="Ready" value={preview.ready} tone="success" />
        <SummaryStat label="Duplicates" value={preview.duplicates} tone="warning" />
        <SummaryStat label="Invalid" value={preview.invalid} tone="destructive" />
        <SummaryStat
          label="New categories"
          value={preview.categoriesToCreate.length}
          tone={preview.categoriesToCreate.length > 0 ? "warning" : "default"}
        />
      </dl>

      {preview.categoriesToCreate.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          These categories will be created:{" "}
          <span className="font-medium text-foreground">{preview.categoriesToCreate.join(", ")}</span>
        </p>
      ) : null}

      {preview.sample.length > 0 ? (
        <div className="overflow-hidden rounded-lg border border-border">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/60 text-[0.65rem] tracking-wide text-muted-foreground uppercase">
              <tr>
                <th className="px-3 py-2 font-medium">Website</th>
                <th className="hidden px-3 py-2 font-medium sm:table-cell">Category</th>
                <th className="px-3 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {preview.sample.map((row, index) => (
                <tr key={`${row.url}-${index}`} className="bg-card">
                  <td className="max-w-[16rem] truncate px-3 py-2">
                    <span className="block truncate font-medium text-foreground">{row.name || "—"}</span>
                    <span className="block truncate text-muted-foreground">{row.url}</span>
                  </td>
                  <td className="hidden max-w-[10rem] truncate px-3 py-2 text-muted-foreground sm:table-cell">
                    {row.category ?? "—"}
                  </td>
                  <td className="px-3 py-2">
                    <StatusBadge status={row.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {preview.issues.length > 0 ? (
        <details className="rounded-lg border border-border bg-muted/25 px-3 py-2">
          <summary className="cursor-pointer text-xs font-medium text-foreground">
            {preview.issues.length} skipped row{preview.issues.length === 1 ? "" : "s"} — show why
          </summary>
          <ul className="mt-2 space-y-1">
            {preview.issues.map((issue, index) => (
              <li key={index} className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">Row {issue.row}:</span> {issue.message}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button size="sm" onClick={onConfirm} disabled={busy || preview.ready === 0}>
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {busy ? "Importing…" : `Import ${preview.ready} link${preview.ready === 1 ? "" : "s"}`}
        </Button>
      </div>
    </div>
  );
}

function SummaryStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "success" | "warning" | "destructive" | "default";
}) {
  return (
    <div className="rounded-lg bg-muted/50 px-3 py-2">
      <dt className="text-[0.65rem] tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd
        className={cn(
          "text-lg font-semibold tabular-nums",
          tone === "success" && "text-success",
          tone === "warning" && "text-warning",
          tone === "destructive" && "text-destructive",
          tone === "default" && "text-foreground",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function StatusBadge({ status }: { status: "new" | "duplicate" | "invalid" }) {
  if (status === "new") {
    return (
      <Badge variant="success">
        <CheckCircle2 className="size-3" aria-hidden="true" />
        New
      </Badge>
    );
  }
  if (status === "duplicate") {
    return (
      <Badge variant="warning">
        <TriangleAlert className="size-3" aria-hidden="true" />
        Duplicate
      </Badge>
    );
  }
  return (
    <Badge variant="destructive">
      <XCircle className="size-3" aria-hidden="true" />
      Invalid
    </Badge>
  );
}
