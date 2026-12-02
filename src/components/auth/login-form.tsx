"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/form";
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginAction, type LoginState } from "@/lib/actions/auth";
import { loginSchema, type LoginInput } from "@/lib/validation";
import { cn } from "@/lib/utils";

export function LoginForm({ sessionTtlHours }: { sessionTtlHours: number }) {
  const [state, setState] = React.useState<LoginState>(null);
  const [showPassword, setShowPassword] = React.useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodFormResolver<LoginInput>(loginSchema),
    defaultValues: { identifier: "", password: "" },
  });

  async function onSubmit(values: LoginInput) {
    setState(null);
    const result = await loginAction(values);

    if (result && !result.ok) {
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        setError(field as keyof LoginInput, { message });
      }
      setState(result);
    }
    // On success the action redirects; nothing else to do here.
  }

  const disabled = !!state && !state.ok && (state.retryAfterSeconds ?? 0) > 0;

  return (
    <div>
      <div className="mb-8">
        <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
          <ShieldCheck className="size-5" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-xl font-semibold tracking-tight text-foreground">Sign in</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Use your administrator credentials to open the dashboard.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {state && !state.ok && state.error ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
          >
            <p className="font-medium">{state.error}</p>
            {state.remainingAttempts !== undefined && state.remainingAttempts > 0 && !state.retryAfterSeconds ? (
              <p className="mt-0.5 opacity-80">
                {state.remainingAttempts} attempt{state.remainingAttempts === 1 ? "" : "s"} remaining before a short lockout.
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="identifier">Username or email</Label>
          <Input
            id="identifier"
            autoComplete="username"
            autoFocus
            placeholder="admin"
            aria-invalid={!!errors.identifier}
            {...register("identifier")}
          />
          {errors.identifier ? (
            <p className="text-xs text-destructive">{errors.identifier.message}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••••"
              className="pr-10"
              aria-invalid={!!errors.password}
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute inset-y-0 right-0 flex w-10 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {errors.password ? <p className="text-xs text-destructive">{errors.password.message}</p> : null}
        </div>

        <Button type="submit" className="w-full" disabled={isSubmitting || disabled}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <div className={cn("mt-6 space-y-2 text-[0.7rem] leading-relaxed text-muted-foreground")}>
        <p>
          Sessions expire after {sessionTtlHours} hour{sessionTtlHours === 1 ? "" : "s"} of inactivity and can be
          revoked at any time from Settings.
        </p>
        <p>
          There is no self-service password reset — this is a private, single-administrator installation. If you lose
          access, reset the password from the server (see the README).
        </p>
      </div>
    </div>
  );
}
