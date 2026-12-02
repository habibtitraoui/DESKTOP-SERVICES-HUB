"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { KeyRound, Loader2, LogOut, Monitor, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  changePasswordAction,
  destroyAllSessionsAction,
  revokeOtherSessionsAction,
  revokeSessionAction,
  updateProfileAction,
} from "@/lib/actions/auth";
import type { SessionRow, SessionUser } from "@/lib/auth";
import {
  passwordChangeSchema,
  profileSchema,
  type PasswordChangeInput,
  type ProfileInput,
} from "@/lib/validation";
import { formatDateTime, timeAgo } from "@/lib/utils";

function parseUserAgent(agent: string | null): string {
  if (!agent) return "Unknown device";
  const browser = /Edg\//.test(agent)
    ? "Edge"
    : /OPR\//.test(agent)
      ? "Opera"
      : /Chrome\//.test(agent)
        ? "Chrome"
        : /Safari\//.test(agent)
          ? "Safari"
          : /Firefox\//.test(agent)
            ? "Firefox"
            : "Browser";
  const os = /Windows/.test(agent)
    ? "Windows"
    : /Mac OS X/.test(agent)
      ? "macOS"
      : /Android/.test(agent)
        ? "Android"
        : /(iPhone|iPad|iPod)/.test(agent)
          ? "iOS"
          : /Linux/.test(agent)
            ? "Linux"
            : "Unknown OS";
  return `${browser} on ${os}`;
}

export function AccountSection({ user, sessions }: { user: SessionUser; sessions: SessionRow[] }) {
  return (
    <div className="space-y-8">
      <ProfileForm user={user} />
      <PasswordForm />
      <SessionsPanel sessions={sessions} />
    </div>
  );
}

function ProfileForm({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [saving, setSaving] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: { username: user.username, email: user.email },
  });

  async function onSubmit(values: ProfileInput) {
    setSaving(true);
    const result = await updateProfileAction(values);
    setSaving(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(result.message);
    reset(values);
    router.refresh();
  }

  return (
    <section className="rounded-xl border border-border bg-card shadow-card">
      <header className="flex items-center gap-2.5 border-b border-border px-5 py-4">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <UserRound className="size-4" aria-hidden="true" />
        </span>
        <div>
          <h3 className="text-sm font-semibold text-foreground">Account details</h3>
          <p className="text-xs text-muted-foreground">How you sign in to this private installation.</p>
        </div>
      </header>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 px-5 py-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="profile-username">Username</Label>
            <Input id="profile-username" autoComplete="username" aria-invalid={!!errors.username} {...register("username")} />
            {errors.username ? <p className="text-xs text-destructive">{errors.username.message}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="profile-email">Email</Label>
            <Input id="profile-email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
            {errors.email ? <p className="text-xs text-destructive">{errors.email.message}</p> : null}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Last sign-in: {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "—"}
          </p>
          <Button type="submit" size="sm" disabled={saving || !isDirty}>
            {saving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>
    </section>
  );
}

function PasswordForm() {
  const router = useRouter();
  const [saving, setSaving] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<PasswordChangeInput>({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  async function onSubmit(values: PasswordChangeInput) {
    setSaving(true);
    const result = await changePasswordAction(values);
    setSaving(false);

    if (!result.ok) {
      toast.error(result.error);
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        setError(field as keyof PasswordChangeInput, { message });
      }
      return;
    }

    toast.success(result.message);
    reset();
    router.refresh();
  }

  return (
    <section className="rounded-xl border border-border bg-card shadow-card">
      <header className="flex items-center gap-2.5 border-b border-border px-5 py-4">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <KeyRound className="size-4" aria-hidden="true" />
        </span>
        <div>
          <h3 className="text-sm font-semibold text-foreground">Change password</h3>
          <p className="text-xs text-muted-foreground">
            Changing it signs out every other device automatically.
          </p>
        </div>
      </header>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 px-5 py-4">
        <div className="space-y-1.5">
          <Label htmlFor="currentPassword">Current password</Label>
          <Input
            id="currentPassword"
            type="password"
            autoComplete="current-password"
            aria-invalid={!!errors.currentPassword}
            {...register("currentPassword")}
          />
          {errors.currentPassword ? <p className="text-xs text-destructive">{errors.currentPassword.message}</p> : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="newPassword">New password</Label>
            <Input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              aria-invalid={!!errors.newPassword}
              {...register("newPassword")}
            />
            {errors.newPassword ? <p className="text-xs text-destructive">{errors.newPassword.message}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirmPassword">Confirm new password</Label>
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              aria-invalid={!!errors.confirmPassword}
              {...register("confirmPassword")}
            />
            {errors.confirmPassword ? (
              <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
            ) : null}
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            {saving ? "Updating…" : "Update password"}
          </Button>
        </div>
      </form>
    </section>
  );
}

function SessionsPanel({ sessions }: { sessions: SessionRow[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = React.useState<string | null>(null);

  async function revoke(id: string) {
    setBusyId(id);
    const result = await revokeSessionAction(id);
    setBusyId(null);
    if (!result.ok) toast.error(result.error);
    else toast.success(result.message);
    router.refresh();
  }

  async function revokeOthers() {
    setBusyId("others");
    const result = await revokeOtherSessionsAction();
    setBusyId(null);
    if (!result.ok) toast.error(result.error);
    else toast.success(result.message);
    router.refresh();
  }

  async function revokeAll() {
    setBusyId("all");
    toast.success("Signed out of every device.");
    await destroyAllSessionsAction();
    router.refresh();
  }

  const others = sessions.filter((session) => !session.current);

  return (
    <section className="rounded-xl border border-border bg-card shadow-card">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Monitor className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Active sessions</h3>
            <p className="text-xs text-muted-foreground">
              {sessions.length} active · expires automatically after the configured idle period
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={revokeOthers} disabled={busyId !== null || others.length === 0}>
            Sign out others
          </Button>
          <Button variant="destructive" size="sm" onClick={revokeAll} disabled={busyId !== null}>
            <LogOut className="size-3.5" aria-hidden="true" />
            Sign out everywhere
          </Button>
        </div>
      </header>

      <ul className="divide-y divide-border">
        {sessions.map((session) => (
          <li key={session.id} className="flex items-center gap-3 px-5 py-3">
            <Monitor className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 truncate text-sm font-medium text-foreground">
                {parseUserAgent(session.userAgent)}
                {session.current ? <Badge variant="success">This device</Badge> : null}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                Started {timeAgo(session.createdAt)} · expires {formatDateTime(session.expiresAt)}
              </p>
            </div>
            {!session.current ? (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => revoke(session.id)}
                disabled={busyId !== null}
                aria-label="Revoke session"
              >
                {busyId === session.id ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="size-4" />
                )}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
