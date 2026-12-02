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
import { deleteWebsiteAction } from "@/lib/actions/websites";
import type { WebsiteDto } from "@/lib/queries";

export function DeleteWebsiteDialog({
  website,
  onOpenChange,
}: {
  website: WebsiteDto | null;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  async function confirm() {
    if (!website) return;
    setPending(true);
    const result = await deleteWebsiteAction(website.id);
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
    <Dialog open={Boolean(website)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TriangleAlert className="size-4 text-destructive" aria-hidden="true" />
            Delete this shortcut?
          </DialogTitle>
          <DialogDescription>
            This only removes the shortcut from your dashboard. The external website is not affected in any way.
          </DialogDescription>
        </DialogHeader>

        {website ? (
          <div className="px-5 py-4">
            <div className="rounded-lg border border-border bg-muted/40 px-3 py-2.5">
              <p className="truncate text-sm font-medium text-foreground">{website.name}</p>
              <p className="truncate text-xs text-muted-foreground">{website.url}</p>
            </div>
            {website.openCount > 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">
                Its opening history ({website.openCount} click{website.openCount === 1 ? "" : "s"}) is deleted with it.
              </p>
            ) : null}
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={confirm} disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Trash2 className="size-4" />}
            {pending ? "Deleting…" : "Delete shortcut"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
