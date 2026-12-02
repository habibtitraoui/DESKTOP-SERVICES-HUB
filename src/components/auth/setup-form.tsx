"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Loader2, UserRoundPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setupAction, type SetupState } from "@/lib/actions/auth";
import { setupSchema, type SetupInput } from "@/lib/validation";

const REQUIREMENTS = [
  { test: (v: string) => v.length >= 10, label: "At least 10 characters" },
  { test: (v: string) => /[a-zA-Z]/.test(v), label: "Contains a letter" },
  { test: (v: string) => /[0-9]/.test(v), label: "Contains a number" },
];

export function SetupForm() {
  const router = useRouter();
  const [state, setState] = React.useState<SetupState>(null);
  const [password, setPassword] = React.useState("");

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SetupInput>({
    resolver: zodResolver(setupSchema),
    defaultValues: { username: "", email: "", password: "", confirmPassword: "" },
  });

  React.useEffect(() => {
    const subscription = watch((values) => setPassword(values.password ?? ""));
    return () => subscription.unsubscribe();
  }, [watch]);

  async function onSubmit(values: SetupInput) {
    setState(null);
    const result = await setupAction(values);
    if (result && !result.ok) {
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        setError(field as keyof SetupInput, { message });
      }
      setState(result);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div>
      <div className="mb-8">
        <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
          <UserRoundPlus className="size-5" aria-hidden="true" />
        </span>
        <p className="mt-4 text-[0.68rem] font-semibold tracking-[0.12em] text-primary uppercase">
          First run
        </p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground">
          Create the administrator account
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          This is a private installation with exactly one account. Once created, this page is disabled.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {state && !state.ok && state.error ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
          >
            {state.error}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="username">Username</Label>
          <Input id="username" autoComplete="username" autoFocus placeholder="admin" aria-invalid={!!errors.username} {...register("username")} />
          {errors.username ? <p className="text-xs text-destructive">{errors.username.message}</p> : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={!!errors.email}
            {...register("email")}
          />
          {errors.email ? <p className="text-xs text-destructive">{errors.email.message}</p> : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="Choose a strong password"
            aria-invalid={!!errors.password}
            {...register("password")}
          />
          {errors.password ? <p className="text-xs text-destructive">{errors.password.message}</p> : null}

          <ul className="mt-2 space-y-1">
            {REQUIREMENTS.map((requirement) => {
              const met = requirement.test(password);
              return (
                <li
                  key={requirement.label}
                  className={
                    met
                      ? "flex items-center gap-1.5 text-[0.7rem] text-success"
                      : "flex items-center gap-1.5 text-[0.7rem] text-muted-foreground"
                  }
                >
                  <span
                    className={
                      met
                        ? "flex size-3 items-center justify-center rounded-full bg-success/20 text-[0.55rem]"
                        : "size-3 rounded-full border border-border"
                    }
                    aria-hidden="true"
                  >
                    {met ? "✓" : null}
                  </span>
                  {requirement.label}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword">Confirm password</Label>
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

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {isSubmitting ? "Creating account…" : "Create account & sign in"}
        </Button>
      </form>

      <p className="mt-6 text-[0.7rem] leading-relaxed text-muted-foreground">
        The password is hashed with bcrypt before it is stored. It never appears in the frontend bundle, logs or
        exports.
      </p>
    </div>
  );
}
