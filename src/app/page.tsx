import { redirect } from "next/navigation";
import { getSessionUser, isSetupComplete } from "@/lib/auth";

/**
 * Entry point: sends the visitor to first-run setup, the login page or the
 * dashboard depending on the current state of the application.
 */
export default async function RootPage() {
  const ready = await isSetupComplete();
  if (!ready) redirect("/setup");

  const user = await getSessionUser();
  redirect(user ? "/dashboard" : "/login");
}
