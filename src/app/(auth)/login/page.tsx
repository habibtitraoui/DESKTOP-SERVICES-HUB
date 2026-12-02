import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getSessionUser, isSetupComplete, sessionTtlHours } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  const ready = await isSetupComplete();
  if (!ready) redirect("/setup");

  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  return <LoginForm sessionTtlHours={sessionTtlHours()} />;
}
