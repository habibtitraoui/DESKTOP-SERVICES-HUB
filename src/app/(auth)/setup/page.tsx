import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SetupForm } from "@/components/auth/setup-form";
import { isSetupComplete } from "@/lib/auth";

export const metadata: Metadata = { title: "Create administrator account" };

/**
 * Must never be prerendered: whether this page is reachable depends on the
 * database at request time. A static build would bake in the redirect and
 * permanently hide first-run setup on a fresh installation.
 */
export const dynamic = "force-dynamic";

/** First-run setup — only reachable while no administrator exists (§3.3). */
export default async function SetupPage() {
  const ready = await isSetupComplete();
  if (ready) redirect("/login");

  return <SetupForm />;
}
