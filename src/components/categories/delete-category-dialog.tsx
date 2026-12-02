"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { deleteCategoryAction } from "@/lib/actions/categories";
import { cn } from "@/lib/utils";
import type { CategoryDto } from "@/lib/queries";

/**
 * Deleting a category never silently deletes its websites (§6.3): when the
 * category still contains shortcuts the administrator must choose where they
 * go — another category, or "Uncategorised".
 */
export function DeleteCategoryDialog({
  category,
  categories,
  onOpenChange,
}: {
  category: CategoryDto | null;
  categories: CategoryDto[];
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [strategy, setStrategy] = React.useState<"reassign" | "uncategorize">("uncategorize");
  const [target, setTarget] = React.useState<string>("");
  const [pending, setPending] = React.useState(false);

  const others = categories.filter((item) => item.id !== category?.id);
  const hasWebsites = (category?.websiteCount ?? 0) > 0;

  React.useEffect(() => {
    if (category) {
      setStrategy(others.length > 0 ? "reassign" : "uncategorize");
      setTarget(others[0]?.id ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category?.id]);

  async function confirm() {
    if (!category) return;
    setPending(true);
    const result = await deleteCategoryAction(category.id, strategy, strategy === "reassign" ? target : null);
    setPending(false);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    toast.success(result.message);
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Dialog open={Boolean(category)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TriangleAlert className="size-4 text-destructive" aria-hidden="true" />
            Delete “{category?.name}”?
          </DialogTitle>
          <DialogDescription>
            {hasWebsites
              ? `This category still contains ${category?.websiteCount} website${category?.websiteCount === 1 ? "" : "s"}. They are never deleted — choose where they should go.`
              : "This category is empty, so nothing else is affected."}
          </DialogDescription>
        </DialogHeader>

        {hasWebsites ? (
          <div className="space-y-3 px-5 py-4">
            <div className="space-y-2">
              {(
                [
                  {
                    value: "reassign",
                    label: "Move them to another category",
                    disabled: others.length === 0,
                  },
                  { value: "uncategorize", label: "Move them to Uncategorised", disabled: false },
                ] as const
              ).map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    "flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 transition-colors",
                    strategy === option.value
                      ? "border-primary bg-primary/8"
                      : "border-border hover:border-foreground/20",
                    option.disabled && "cursor-not-allowed opacity-50",
                  )}
                >
                  <input
                    type="radio"
                    name="delete-strategy"
                    value={option.value}
                    checked={strategy === option.value}
                    disabled={option.disabled}
                    onChange={() => setStrategy(option.value)}
                    className="mt-0.5 size-4 accent-[var(--primary)]"
                  />
                  <span className="text-sm text-foreground">{option.label}</span>
                </label>
              ))}
            </div>

            {strategy === "reassign" && others.length > 0 ? (
              <div className="space-y-1.5">
                <label htmlFor="reassign-target" className="text-xs font-medium text-foreground">
                  Move to
                </label>
                <Select value={target} onValueChange={setTarget}>
                  <SelectTrigger id="reassign-target">
                    <SelectValue placeholder="Choose a category" />
                  </SelectTrigger>
                  <SelectContent>
                    {others.map((option) => (
                      <SelectItem key={option.id} value={option.id}>
                        {option.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={confirm} disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Trash2 className="size-4" />}
            {pending ? "Deleting…" : "Delete category"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
