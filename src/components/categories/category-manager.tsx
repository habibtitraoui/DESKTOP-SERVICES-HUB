"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  EyeOff,
  FolderOpen,
  Link2,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { CategoryGlyph } from "@/components/shared/category-icon";
import { CategoryFormDialog } from "@/components/categories/category-form-dialog";
import { DeleteCategoryDialog } from "@/components/categories/delete-category-dialog";
import { moveCategoryAction } from "@/lib/actions/categories";
import { readableOn } from "@/lib/color";
import { pluralise } from "@/lib/utils";
import type { CategoryDto } from "@/lib/queries";

export function CategoryManager({ categories }: { categories: CategoryDto[] }) {
  const router = useRouter();
  const [creating, setCreating] = React.useState(false);
  const [editing, setEditing] = React.useState<CategoryDto | null>(null);
  const [deleting, setDeleting] = React.useState<CategoryDto | null>(null);

  async function move(category: CategoryDto, direction: "up" | "down") {
    const result = await moveCategoryAction(category.id, direction);
    if (result.ok) {
      if (result.message !== "Already at the edge of the list.") toast.success(result.message);
    } else {
      toast.error(result.error);
    }
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {pluralise(categories.length, "category")} ·{" "}
          {pluralise(categories.reduce((sum, category) => sum + category.websiteCount, 0), "website")} organised
        </p>
        <Button onClick={() => setCreating(true)}>
          <Plus className="size-4" aria-hidden="true" />
          New category
        </Button>
      </div>

      {categories.length === 0 ? (
        <EmptyState
          icon={<FolderOpen />}
          title="No categories yet"
          description="Categories keep the directory tidy — for example Visa & Travel, Government Services or Banking & Finance."
          action={
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus className="size-4" aria-hidden="true" />
              Create your first category
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {categories.map((category, index) => {
            const color = category.color ?? "#64748b";
            return (
              <article
                key={category.id}
                className="group relative flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-card transition-[border-color,box-shadow] duration-200 hover:border-foreground/15 hover:shadow-pop"
              >
                <div className="flex items-start gap-3">
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: `${color}1f`, color }}
                  >
                    <CategoryGlyph name={category.icon} className="size-5" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <h3 className="truncate text-sm font-semibold tracking-tight text-foreground">
                        {category.name}
                      </h3>
                      {!category.isActive ? (
                        <span className="inline-flex items-center gap-0.5 rounded bg-muted px-1 py-0.5 text-[0.6rem] text-muted-foreground">
                          <EyeOff className="size-2.5" aria-hidden="true" />
                          hidden
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {category.description || "No description"}
                    </p>
                  </div>

                  <div className="relative z-[2] flex shrink-0 items-center gap-0.5">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-xs" aria-label="Category actions">
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem
                          disabled={index === 0}
                          onSelect={() => move(category, "up")}
                        >
                          <ArrowUp />
                          Move up
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={index === categories.length - 1}
                          onSelect={() => move(category, "down")}
                        >
                          <ArrowDown />
                          Move down
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem asChild>
                          <a href={`/websites?category=${category.id}`}>
                            <Link2 />
                            View websites
                          </a>
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setEditing(category)}>
                          <Pencil />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onSelect={() => setDeleting(category)}
                          className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                        >
                          <Trash2 />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[0.65rem] font-medium"
                    style={{ backgroundColor: `${color}1f`, color }}
                  >
                    <span
                      className="size-1.5 rounded-full"
                      style={{ backgroundColor: color, color: readableOn(color) }}
                      aria-hidden="true"
                    />
                    {pluralise(category.websiteCount, "website")}
                  </span>
                  <a
                    href={`/websites?category=${category.id}`}
                    className="text-xs font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                  >
                    Open →
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <CategoryFormDialog
        open={creating || Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) {
            setCreating(false);
            setEditing(null);
          }
        }}
        category={editing}
        nextSortOrder={categories.length}
      />

      <DeleteCategoryDialog
        category={deleting}
        categories={categories}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      />
    </div>
  );
}
