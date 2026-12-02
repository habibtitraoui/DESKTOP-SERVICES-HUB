"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { logoutAction } from "@/lib/actions/auth";
import { initialsOf } from "@/lib/utils";
import type { SessionUser } from "@/lib/auth";

export function UserMenu({ user, align = "end" }: { user: SessionUser; align?: "start" | "end" }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  function handleLogout() {
    startTransition(async () => {
      toast.success("Signed out.");
      await logoutAction();
      router.refresh();
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex cursor-pointer items-center gap-2 rounded-lg p-1 outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-primary/60"
          aria-label="Account menu"
        >
          <Avatar className="size-7">
            <AvatarFallback className="bg-sidebar-primary/15 text-[0.65rem] font-semibold text-sidebar-primary">
              {initialsOf(user.username)}
            </AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-60">
        <DropdownMenuLabel>Administrator</DropdownMenuLabel>
        <div className="px-2 pb-2">
          <p className="truncate text-sm font-medium text-foreground">{user.username}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a href="/settings">
            <span>Settings</span>
          </a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={(event) => {
            event.preventDefault();
            handleLogout();
          }}
          disabled={pending}
          className="text-destructive focus:bg-destructive/10 focus:text-destructive"
        >
          {pending ? "Signing out…" : "Log out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
