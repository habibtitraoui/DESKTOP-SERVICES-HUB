"use client";

import { useState } from "react";
import { faviconUrlFor } from "@/lib/url";
import { gradientFor, readableOn } from "@/lib/color";
import { cn, initialsOf } from "@/lib/utils";

export type WebsiteIconSource = {
  name: string;
  url: string;
  icon?: string | null;
  categoryColor?: string | null;
};

type Size = "xs" | "sm" | "md" | "lg";

const SIZES: Record<Size, { box: string; text: string }> = {
  xs: { box: "size-6 rounded-md", text: "text-[0.6rem]" },
  sm: { box: "size-8 rounded-lg", text: "text-[0.7rem]" },
  md: { box: "size-10 rounded-xl", text: "text-sm" },
  lg: { box: "size-12 rounded-xl", text: "text-base" },
};

/**
 * Visual identity for a shortcut (§10), in priority order:
 *   1. an uploaded image (stored as a data URL)
 *   2. a manually chosen glyph/emoji
 *   3. the site's own /favicon.ico — requested by the browser directly, never
 *      through a third-party favicon service, and never fetched by the server
 *   4. generated initials on a deterministic gradient
 */
export function WebsiteIcon({
  website,
  size = "md",
  iconMode = "favicon",
  className,
}: {
  website: WebsiteIconSource;
  size?: Size;
  iconMode?: "favicon" | "initials";
  className?: string;
}) {
  const [faviconFailed, setFaviconFailed] = useState(false);
  const dimensions = SIZES[size];
  const custom = website.icon?.trim();

  const shell = cn(
    "relative flex shrink-0 items-center justify-center overflow-hidden",
    dimensions.box,
    className,
  );

  if (custom?.startsWith("data:image/")) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={custom} alt="" className={cn(shell, "border border-border/60 bg-white object-cover")} />
    );
  }

  if (custom) {
    return (
      <span className={cn(shell, "border border-border/60 bg-card text-lg leading-none")}>
        <span aria-hidden="true">{custom}</span>
      </span>
    );
  }

  const favicon = iconMode === "favicon" && !faviconFailed ? faviconUrlFor(website.url) : null;

  if (favicon) {
    return (
      <span className={cn(shell, "border border-border/60 bg-white")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={favicon}
          alt=""
          width={24}
          height={24}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFaviconFailed(true)}
          className="size-1/2 object-contain"
        />
      </span>
    );
  }

  const base = website.categoryColor ?? null;
  const background = gradientFor(base, website.name);

  return (
    <span
      className={cn(shell, "border border-black/5 font-semibold tracking-tight dark:border-white/10")}
      style={{ background, color: readableOn(base ?? "#0d9488") }}
      aria-hidden="true"
    >
      <span className={cn("leading-none", dimensions.text)}>{initialsOf(website.name)}</span>
    </span>
  );
}
