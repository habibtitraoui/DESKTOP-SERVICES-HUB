"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ExternalLink,
  Eye,
  EyeOff,
  MoreHorizontal,
  Pencil,
  Star,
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
import { WebsiteIcon } from "@/components/shared/website-icon";
import { recordVisitAction, toggleActiveAction, toggleFavoriteAction } from "@/lib/actions/websites";
import { hostnameOf, safeHref } from "@/lib/url";
import { cn } from "@/lib/utils";
import type { WebsiteDto } from "@/lib/queries";

export function WebsiteCard({
  website,
  density = "comfortable",
  iconMode = "favicon",
  onEdit,
  onDelete,
  className,
}: {
  website: WebsiteDto;
  density?: "comfortable" | "compact";
  iconMode?: "favicon" | "initials";
  onEdit?: (website: WebsiteDto) => void;
  onDelete?: (website: WebsiteDto) => void;
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const href = safeHref(website.url);
  const compact = density === "compact";

  function refresh() {
    startTransition(() => {
      router.refresh();
    });
  }

  function handleOpen() {
    // Fire-and-forget: the browser opens the new tab, we just count the click.
    void recordVisitAction(website.id).then(() => router.refresh());
  }

  function handleFavourite() {
    void toggleFavoriteAction(website.id).then((result) => {
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
      refresh();
    });
  }

  function handleToggleActive() {
    void toggleActiveAction(website.id).then((result) => {
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
      refresh();
    });
  }

  return (
    <article
      className={cn(
        "group relative flex flex-col rounded-xl border border-border bg-card text-card-foreground shadow-card transition-[border-color,box-shadow,transform] duration-200",
        "hover:-translate-y-0.5 hover:border-foreground/15 hover:shadow-pop focus-within:border-primary/40",
        compact ? "gap-2 p-3" : "gap-3 p-4",
        !website.isActive && "opacity-60",
        pending && "opacity-70",
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        <WebsiteIcon
          website={{
            name: website.name,
            url: website.url,
            icon: website.icon,
            categoryColor: website.category?.color,
          }}
          size={compact ? "sm" : "lg"}
          iconMode={iconMode}
          className="z-[2]"
        />

        <div className="min-w-0 flex-1">
          {href ? (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleOpen}
              className="stretched-link block truncate text-sm leading-tight font-semibold tracking-tight text-foreground after:rounded-xl"
            >
              <span className="sr-only">Open </span>
              {website.name}
              <span className="sr-only"> in a new tab</span>
            </a>
          ) : (
            <span className="block truncate text-sm font-semibold text-foreground" title="This URL cannot be opened safely">
              {website.name}
            </span>
          )}

          <p className="mt-0.5 flex items-center gap-1 truncate text-[0.7rem] text-muted-foreground">
            <ExternalLink className="size-3 shrink-0 opacity-60" aria-hidden="true" />
            <span className="truncate">{hostnameOf(website.url)}</span>
          </p>
        </div>

        {/* Actions sit above the stretched link */}
        <div className="relative z-[2] flex shrink-0 items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={handleFavourite}
            aria-label={website.isFavorite ? "Remove from favourites" : "Add to favourites"}
            aria-pressed={website.isFavorite}
            className={cn(
              "text-muted-foreground hover:text-amber-500",
              website.isFavorite && "text-amber-400 hover:text-amber-500",
            )}
          >
            <Star className={cn("size-4", website.isFavorite && "fill-current")} />
          </Button>

          {(onEdit || onDelete) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-xs" aria-label="Website actions" className="text-muted-foreground">
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {href ? (
                  <DropdownMenuItem asChild>
                    <a href={href} target="_blank" rel="noopener noreferrer" onClick={handleOpen}>
                      <ExternalLink />
                      Open website
                    </a>
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem onSelect={handleFavourite}>
                  <Star />
                  {website.isFavorite ? "Remove from favourites" : "Add to favourites"}
                </DropdownMenuItem>
                {onEdit ? (
                  <DropdownMenuItem onSelect={() => onEdit(website)}>
                    <Pencil />
                    Edit details
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={handleToggleActive}>
                  {website.isActive ? <EyeOff /> : <Eye />}
                  {website.isActive ? "Deactivate shortcut" : "Activate shortcut"}
                </DropdownMenuItem>
                {onDelete ? (
                  <DropdownMenuItem
                    onSelect={() => onDelete(website)}
                    className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                  >
                    <Trash2 />
                    Delete shortcut
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Description */}
      {!compact && website.description ? (
        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{website.description}</p>
      ) : null}

      {/* Footer */}
      <div className={cn("mt-auto flex items-center gap-1.5 pt-1", compact && "pt-0")}>
        {website.category ? (
          <span
            className="inline-flex max-w-[9.5rem] items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[0.65rem] font-medium"
            style={{
              backgroundColor: website.category.color ? `${website.category.color}1f` : "var(--muted)",
              color: website.category.color ?? "var(--muted-foreground)",
            }}
          >
            <span className="truncate">{website.category.name}</span>
          </span>
        ) : (
          <span className="inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 text-[0.65rem] font-medium text-muted-foreground">
            Uncategorised
          </span>
        )}

        {website.customLabel ? (
          <span className="truncate rounded-md border border-border px-1.5 py-0.5 text-[0.65rem] text-muted-foreground">
            {website.customLabel}
          </span>
        ) : null}

        <span className="ml-auto flex shrink-0 items-center gap-1 text-[0.65rem] tabular-nums text-muted-foreground/80">
          {!website.isActive ? <EyeOff className="size-3" aria-label="Inactive" /> : null}
          {website.openCount > 0 ? <span title={`Opened ${website.openCount} time${website.openCount === 1 ? "" : "s"} from this dashboard`}>{website.openCount}×</span> : null}
        </span>
      </div>

      {/* Tags */}
      {!compact && website.tags.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {website.tags.slice(0, 4).map((tag) => (
            <span key={tag} className="rounded bg-muted px-1.5 py-0.5 text-[0.62rem] text-muted-foreground">
              #{tag}
            </span>
          ))}
          {website.tags.length > 4 ? (
            <span className="px-1 text-[0.62rem] text-muted-foreground/70">+{website.tags.length - 4}</span>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
