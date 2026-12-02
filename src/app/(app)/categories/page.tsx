import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { listCategories } from "@/lib/queries";
import { CategoryManager } from "@/components/categories/category-manager";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  await requireUser();
  const categories = await listCategories({ includeInactive: true });

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">Categories</h2>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Organise the directory however you work. Deleting a category never deletes its websites — you will always be
          asked where they should move.
        </p>
      </header>

      <CategoryManager categories={categories} />
    </div>
  );
}
