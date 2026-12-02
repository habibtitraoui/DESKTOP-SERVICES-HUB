"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/form";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ImageUp, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { WebsiteIcon } from "@/components/shared/website-icon";
import { createWebsiteAction, updateWebsiteAction } from "@/lib/actions/websites";
import { hostnameOf, validateUrl } from "@/lib/url";
import { websiteSchema, type WebsiteInput } from "@/lib/validation";
import type { CategoryDto, WebsiteDto } from "@/lib/queries";

const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const MAX_ICON_BYTES = 256 * 1024;

const EMPTY_VALUES: WebsiteInput = {
  name: "",
  url: "",
  description: "",
  categoryId: "",
  customLabel: "",
  tags: "",
  isFavorite: false,
  isActive: true,
  sortOrder: 0,
};

function valuesFromWebsite(website: WebsiteDto): WebsiteInput {
  return {
    name: website.name,
    url: website.url,
    description: website.description ?? "",
    categoryId: website.categoryId ?? "",
    customLabel: website.customLabel ?? "",
    tags: website.tags.join(", "),
    isFavorite: website.isFavorite,
    isActive: website.isActive,
    sortOrder: website.sortOrder,
  };
}

export function WebsiteFormDialog({
  open,
  onOpenChange,
  website,
  categories,
  nextSortOrder = 0,
  defaultCategoryId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  website?: WebsiteDto | null;
  categories: CategoryDto[];
  nextSortOrder?: number;
  defaultCategoryId?: string | null;
}) {
  const router = useRouter();
  const editing = Boolean(website);
  const [icon, setIcon] = React.useState<string | null>(website?.icon ?? null);
  const [urlHint, setUrlHint] = React.useState<{ tone: "ok" | "warn" | "error"; text: string } | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<WebsiteInput>({
    resolver: zodFormResolver<WebsiteInput>(websiteSchema),
    defaultValues: website ? valuesFromWebsite(website) : { ...EMPTY_VALUES, categoryId: defaultCategoryId ?? "", sortOrder: nextSortOrder },
  });

  const urlValue = watch("url");
  const categoryId = watch("categoryId");
  const nameValue = watch("name");
  const isFavourite = watch("isFavorite");
  const isActive = watch("isActive");

  React.useEffect(() => {
    if (!open) return;
    setIcon(website?.icon ?? null);
    setUrlHint(null);
    reset(
      website
        ? valuesFromWebsite(website)
        : { ...EMPTY_VALUES, categoryId: defaultCategoryId ?? "", sortOrder: nextSortOrder },
    );
  }, [open, website, reset, defaultCategoryId, nextSortOrder]);

  React.useEffect(() => {
    const raw = (urlValue ?? "").trim();
    if (!raw) {
      setUrlHint(null);
      return;
    }
    const check = validateUrl(raw);
    if (!check.ok) {
      setUrlHint({ tone: "error", text: check.error });
      return;
    }
    setUrlHint({
      tone: check.warning ? "warn" : "ok",
      text: check.warning ?? `Opens ${hostnameOf(check.value)} in a new tab`,
    });
  }, [urlValue]);

  function handleIconFile(file: File | undefined) {
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.error("Use a PNG, JPEG, WebP or GIF image.");
      return;
    }
    if (file.size > MAX_ICON_BYTES) {
      toast.error("That image is larger than 256 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setIcon(reader.result);
        toast.success("Icon updated.");
      }
    };
    reader.onerror = () => toast.error("Could not read that file.");
    reader.readAsDataURL(file);
  }

  async function onSubmit(values: WebsiteInput) {
    setSubmitting(true);
    const payload = editing ? { ...values, id: website!.id } : values;
    const result = editing
      ? await updateWebsiteAction(payload, icon)
      : await createWebsiteAction(payload, icon);
    setSubmitting(false);

    if (!result.ok) {
      toast.error(result.error);
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        if (field in values) {
          // Surface the first server-side field error next to the input.
          setValue(field as keyof WebsiteInput, values[field as keyof WebsiteInput], {
            shouldValidate: true,
            shouldTouch: true,
          });
          void message;
        }
      }
      return;
    }

    toast.success(result.message);
    onOpenChange(false);
    router.refresh();
  }

  const previewWebsite = {
    name: nameValue || "Website name",
    url: (urlValue ?? "").trim() || "https://example.com",
    icon,
    categoryColor: categories.find((c) => c.id === categoryId)?.color ?? null,
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit website" : "Add a website"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Update the shortcut details. The external website itself is never modified."
              : "Save a shortcut to an external website. It opens in a new tab from your dashboard."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex-1 overflow-y-auto">
          <div className="space-y-4 px-5 py-4">
            {/* Identity + live preview */}
            <div className="flex items-center gap-4 rounded-xl border border-border bg-muted/30 p-3">
              <WebsiteIcon website={previewWebsite} size="lg" iconMode="initials" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{previewWebsite.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {previewWebsite.url === "https://example.com"
                    ? "Card preview"
                    : hostnameOf(previewWebsite.url)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Label
                  htmlFor="icon-file"
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                >
                  <ImageUp className="size-3.5" aria-hidden="true" />
                  {icon ? "Replace" : "Upload"}
                </Label>
                <input
                  id="icon-file"
                  type="file"
                  accept={ACCEPTED_TYPES.join(",")}
                  className="sr-only"
                  onChange={(event) => handleIconFile(event.target.files?.[0])}
                />
                {icon ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Remove custom icon"
                    onClick={() => setIcon(null)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="name">Website name</Label>
                <Input id="name" placeholder="Visa France Appointment" aria-invalid={!!errors.name} {...register("name")} />
                {errors.name ? <p className="text-xs text-destructive">{errors.name.message}</p> : null}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="url">Website URL</Label>
                <Input
                  id="url"
                  inputMode="url"
                  placeholder="https://example.com"
                  aria-invalid={!!errors.url}
                  {...register("url")}
                />
                {errors.url ? (
                  <p className="text-xs text-destructive">{errors.url.message}</p>
                ) : urlHint ? (
                  <p
                    className={
                      urlHint.tone === "error"
                        ? "text-xs text-destructive"
                        : urlHint.tone === "warn"
                          ? "text-xs text-amber-600 dark:text-amber-400"
                          : "text-xs text-muted-foreground"
                    }
                  >
                    {urlHint.text}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Only http:// and https:// links are accepted. Other protocols are rejected.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="categoryId">Category</Label>
                <Select
                  value={categoryId || "none"}
                  onValueChange={(value) => setValue("categoryId", value === "none" ? "" : value)}
                >
                  <SelectTrigger id="categoryId" aria-label="Category">
                    <SelectValue placeholder="Choose a category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Uncategorised</SelectItem>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.categoryId ? <p className="text-xs text-destructive">{errors.categoryId.message}</p> : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="customLabel">Custom label</Label>
                <Input id="customLabel" placeholder="e.g. Primary" maxLength={60} {...register("customLabel")} />
                {errors.customLabel ? <p className="text-xs text-destructive">{errors.customLabel.message}</p> : null}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="description">Short description</Label>
                <Textarea
                  id="description"
                  rows={2}
                  maxLength={600}
                  placeholder="Official platform for accessing visa appointment services."
                  {...register("description")}
                />
                {errors.description ? <p className="text-xs text-destructive">{errors.description.message}</p> : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tags">Tags</Label>
                <Input id="tags" placeholder="France, Visa, Appointment" {...register("tags")} />
                <p className="text-xs text-muted-foreground">Comma separated — searchable from the dashboard.</p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sortOrder">Display order</Label>
                <Input id="sortOrder" type="number" min={0} max={9999} {...register("sortOrder")} />
                <p className="text-xs text-muted-foreground">Lower numbers appear first in custom order.</p>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border border-border px-3 py-2.5 sm:col-span-2">
                <div className="min-w-0">
                  <Label htmlFor="isFavorite" className="text-sm">
                    Favourite
                  </Label>
                  <p className="text-xs text-muted-foreground">Pin it to the quick-access row.</p>
                </div>
                <Switch
                  id="isFavorite"
                  checked={isFavourite}
                  onCheckedChange={(checked) => setValue("isFavorite", checked, { shouldDirty: true })}
                />
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border border-border px-3 py-2.5 sm:col-span-2">
                <div className="min-w-0">
                  <Label htmlFor="isActive" className="text-sm">
                    Active
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Deactivated shortcuts stay saved but leave the dashboard.
                  </p>
                </div>
                <Switch
                  id="isActive"
                  checked={isActive}
                  onCheckedChange={(checked) => setValue("isActive", checked, { shouldDirty: true })}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              {submitting ? "Saving…" : editing ? "Save changes" : "Add website"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
