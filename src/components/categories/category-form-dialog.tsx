"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/form";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Loader2 } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORY_COLORS, CATEGORY_ICONS, CategoryGlyph } from "@/components/shared/category-icon";
import { readableOn } from "@/lib/color";
import { createCategoryAction, updateCategoryAction } from "@/lib/actions/categories";
import { categorySchema, type CategoryInput } from "@/lib/validation";
import { cn } from "@/lib/utils";
import type { CategoryDto } from "@/lib/queries";

const EMPTY: CategoryInput = {
  name: "",
  description: "",
  icon: "",
  color: "",
  sortOrder: 0,
  isActive: true,
};

function valuesFrom(category: CategoryDto): CategoryInput {
  return {
    name: category.name,
    description: category.description ?? "",
    icon: category.icon ?? "",
    color: category.color ?? "",
    sortOrder: category.sortOrder,
    isActive: category.isActive,
  };
}

export function CategoryFormDialog({
  open,
  onOpenChange,
  category,
  nextSortOrder = 0,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category?: CategoryDto | null;
  nextSortOrder?: number;
}) {
  const router = useRouter();
  const editing = Boolean(category);
  const [submitting, setSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<CategoryInput>({
    resolver: zodFormResolver<CategoryInput>(categorySchema),
    defaultValues: category ? valuesFrom(category) : { ...EMPTY, sortOrder: nextSortOrder },
  });

  React.useEffect(() => {
    if (!open) return;
    reset(category ? valuesFrom(category) : { ...EMPTY, sortOrder: nextSortOrder });
  }, [open, category, reset, nextSortOrder]);

  const icon = watch("icon");
  const color = watch("color");
  const name = watch("name");
  const isActive = watch("isActive");

  async function onSubmit(values: CategoryInput) {
    setSubmitting(true);
    const payload = editing ? { ...values, id: category!.id } : values;
    const result = editing ? await updateCategoryAction(payload) : await createCategoryAction(payload);
    setSubmitting(false);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    toast.success(result.message);
    onOpenChange(false);
    router.refresh();
  }

  const previewColor = color || CATEGORY_COLORS[0];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit category" : "New category"}</DialogTitle>
          <DialogDescription>
            Categories group your shortcuts. You can create as many as you need and reorder them at any time.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex-1 overflow-y-auto">
          <div className="space-y-4 px-5 py-4">
            {/* Live preview */}
            <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-3">
              <span
                className="flex size-10 shrink-0 items-center justify-center rounded-lg"
                style={{ backgroundColor: `${previewColor}1f`, color: previewColor }}
              >
                <CategoryGlyph name={icon} className="size-5" />
              </span>
              <span
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[0.7rem] font-medium"
                style={{ backgroundColor: `${previewColor}1f`, color: previewColor }}
              >
                <CategoryGlyph name={icon} className="size-3" />
                {name || "Category name"}
              </span>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="category-name">Name</Label>
              <Input
                id="category-name"
                placeholder="Visa & Travel"
                maxLength={120}
                aria-invalid={!!errors.name}
                {...register("name")}
              />
              {errors.name ? <p className="text-xs text-destructive">{errors.name.message}</p> : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="category-description">Description</Label>
              <Textarea
                id="category-description"
                rows={2}
                maxLength={300}
                placeholder="Visa applications, appointment booking and embassy portals."
                {...register("description")}
              />
              {errors.description ? (
                <p className="text-xs text-destructive">{errors.description.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label>Icon</Label>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_ICONS.map((option) => {
                  const active = (icon || "folder") === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      title={option.label}
                      aria-label={option.label}
                      aria-pressed={active}
                      onClick={() => setValue("icon", option.value, { shouldDirty: true })}
                      className={cn(
                        "flex size-9 cursor-pointer items-center justify-center rounded-lg border transition-colors",
                        active
                          ? "border-primary bg-primary/12 text-primary"
                          : "border-border bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground",
                      )}
                    >
                      <option.icon className="size-4" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Colour</Label>
              <div className="flex flex-wrap items-center gap-1.5">
                {CATEGORY_COLORS.map((option) => {
                  const active = (color || "") === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-label={`Use colour ${option}`}
                      aria-pressed={active}
                      onClick={() => setValue("color", option, { shouldDirty: true })}
                      className={cn(
                        "flex size-7 cursor-pointer items-center justify-center rounded-full border-2 transition-transform",
                        active ? "scale-110 border-foreground" : "border-transparent hover:scale-105",
                      )}
                      style={{ backgroundColor: option, color: readableOn(option) }}
                    >
                      {active ? <Check className="size-3.5" aria-hidden="true" /> : null}
                    </button>
                  );
                })}
                <Input
                  className="ml-1 h-7 w-24 font-mono text-xs"
                  placeholder="#0d9488"
                  maxLength={7}
                  aria-label="Custom hex colour"
                  {...register("color")}
                />
              </div>
              {errors.color ? <p className="text-xs text-destructive">{errors.color.message}</p> : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="category-sortOrder">Display order</Label>
                <Input id="category-sortOrder" type="number" min={0} max={9999} {...register("sortOrder")} />
              </div>

              <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5">
                <div className="min-w-0">
                  <Label htmlFor="category-isActive" className="text-sm">
                    Active
                  </Label>
                  <p className="text-xs text-muted-foreground">Hidden categories keep their websites.</p>
                </div>
                <Switch
                  id="category-isActive"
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
              {submitting ? "Saving…" : editing ? "Save changes" : "Create category"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
