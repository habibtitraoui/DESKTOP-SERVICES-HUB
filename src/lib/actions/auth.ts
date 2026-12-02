"use server";

import { compare, hash } from "bcryptjs";
import { and, eq, ne, or, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { adminUsers, sessions } from "@/db/schema";
import {
  SESSION_COOKIE,
  clientHints,
  createSession,
  destroyAllSessions,
  destroyCurrentSession,
  findAdminByIdentifier,
  getSessionUser,
  hashToken,
  requireUser,
  revokeSession,
} from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { checkLoginRateLimit, recordLoginAttempt } from "@/lib/rate-limit";
import {
  loginSchema,
  passwordChangeSchema,
  profileSchema,
  setupSchema,
} from "@/lib/validation";
import { fail, fieldErrorsOf, ok, type ActionResult, type FormState } from "@/lib/action-result";

/** A fixed dummy hash so unknown usernames still pay a bcrypt round (timing). */
const DUMMY_HASH = "$2a$12$C6UzMDM.H6dfI/f/IKcEeO7ZBpDLm0VjwJtL9YqGyWvYq0Cn0mQ6u";

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} second${seconds === 1 ? "" : "s"}`;
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"}`;
  const hours = Math.ceil(minutes / 60);
  return `${hours} hour${hours === 1 ? "" : "s"}`;
}

async function currentSessionHash(): Promise<string> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  return token ? hashToken(token) : "";
}

// ---------------------------------------------------------------------------
// Login (§3)
// ---------------------------------------------------------------------------

export type LoginState = FormState;

export async function loginAction(input: unknown): Promise<LoginState> {
  const parsed = loginSchema.safeParse(input ?? {});

  if (!parsed.success) {
    return { ok: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsOf(parsed.error) };
  }

  const { identifier, password } = parsed.data;
  const { ip, userAgent } = await clientHints();

  const limit = await checkLoginRateLimit(identifier);
  if (!limit.allowed) {
    return {
      ok: false,
      error: `Too many failed attempts. Try again in ${formatDuration(limit.retryAfterSeconds)}.`,
      retryAfterSeconds: limit.retryAfterSeconds,
    };
  }

  const user = await findAdminByIdentifier(identifier);
  const passwordMatches = user
    ? await compare(password, user.passwordHash)
    : await compare(password, DUMMY_HASH);

  if (!user || !passwordMatches) {
    await recordLoginAttempt(identifier, false, ip);
    await logAudit("auth.login_failed", "admin_user", user?.id ?? null, {
      identifier: identifier.toLowerCase(),
    });
    return {
      ok: false,
      error: "Incorrect username or password.",
      remainingAttempts: Math.max(0, limit.remainingAttempts - 1),
    };
  }

  await recordLoginAttempt(identifier, true, ip);

  try {
    const db = await getDb();
    await db.update(adminUsers).set({ lastLoginAt: new Date() }).where(eq(adminUsers.id, user.id));
  } catch {
    /* non-fatal */
  }

  await createSession(user.id, userAgent);
  await logAudit("auth.login", "admin_user", user.id);
  redirect("/dashboard");
}

// ---------------------------------------------------------------------------
// First-run setup
// ---------------------------------------------------------------------------

export type SetupState = FormState;

export async function setupAction(input: unknown): Promise<SetupState> {
  const db = await getDb();
  const existing = await db.select({ id: adminUsers.id }).from(adminUsers).limit(1);
  if (existing.length > 0) {
    return { ok: false, error: "An administrator account already exists. Sign in instead." };
  }

  const parsed = setupSchema.safeParse(input ?? {});

  if (!parsed.success) {
    return { ok: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsOf(parsed.error) };
  }

  const passwordHash = await hash(parsed.data.password, 12);
  const [created] = await db
    .insert(adminUsers)
    .values({
      username: parsed.data.username,
      email: parsed.data.email.toLowerCase(),
      passwordHash,
    })
    .returning({ id: adminUsers.id });

  const { userAgent } = await clientHints();
  await createSession(created.id, userAgent);
  await logAudit("auth.setup", "admin_user", created.id);

  revalidatePath("/", "layout");
  redirect("/dashboard");
}

// ---------------------------------------------------------------------------
// Logout
// ---------------------------------------------------------------------------

export async function logoutAction(): Promise<void> {
  const user = await getSessionUser();
  await destroyCurrentSession();
  if (user) await logAudit("auth.logout", "admin_user", user.id);
  revalidatePath("/", "layout");
  redirect("/login");
}

// ---------------------------------------------------------------------------
// Account settings (§12.1)
// ---------------------------------------------------------------------------

export async function updateProfileAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return fail("Check the highlighted fields.", fieldErrorsOf(parsed.error));

  const db = await getDb();
  const { username } = parsed.data;
  const email = parsed.data.email.toLowerCase();

  const clash = await db
    .select({ id: adminUsers.id, username: adminUsers.username, email: adminUsers.email })
    .from(adminUsers)
    .where(
      or(
        sql`lower(${adminUsers.username}) = ${username.toLowerCase()}`,
        sql`lower(${adminUsers.email}) = ${email}`,
      ),
    )
    .limit(5);

  const taken = clash.find((row) => row.id !== user.id);
  if (taken) {
    const which = taken.username.toLowerCase() === username.toLowerCase() ? "username" : "email";
    return fail(`That ${which} is already in use.`);
  }

  await db.update(adminUsers).set({ username, email }).where(eq(adminUsers.id, user.id));
  await logAudit("auth.account_updated", "admin_user", user.id, { username, email });
  revalidatePath("/", "layout");
  return ok("Account details updated.");
}

export async function changePasswordAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = passwordChangeSchema.safeParse(input);
  if (!parsed.success) return fail("Check the highlighted fields.", fieldErrorsOf(parsed.error));

  const db = await getDb();
  const [row] = await db
    .select({ passwordHash: adminUsers.passwordHash })
    .from(adminUsers)
    .where(eq(adminUsers.id, user.id))
    .limit(1);

  if (!row) return fail("Account not found.");

  const matches = await compare(parsed.data.currentPassword, row.passwordHash);
  if (!matches) {
    return fail("Your current password is incorrect.", {
      currentPassword: "Incorrect password.",
    });
  }

  if (parsed.data.newPassword === parsed.data.currentPassword) {
    return fail("Choose a password you have not used before.", {
      newPassword: "Must differ from the current password.",
    });
  }

  const passwordHash = await hash(parsed.data.newPassword, 12);
  await db.update(adminUsers).set({ passwordHash }).where(eq(adminUsers.id, user.id));

  // Invalidate every other session so a stolen cookie cannot survive the change.
  const keepHash = await currentSessionHash();
  const removed = await db
    .delete(sessions)
    .where(and(eq(sessions.userId, user.id), ne(sessions.tokenHash, keepHash)))
    .returning({ id: sessions.id });

  await logAudit("auth.password_changed", "admin_user", user.id, {
    otherSessionsRevoked: removed.length,
  });

  const suffix =
    removed.length > 0
      ? ` ${removed.length} other session${removed.length === 1 ? "" : "s"} signed out.`
      : "";
  return ok(`Password updated.${suffix}`);
}

export async function revokeSessionAction(sessionId: string): Promise<ActionResult> {
  const user = await requireUser();
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return fail("Invalid session.");

  const removed = await revokeSession(sessionId, user.id);
  if (!removed) return fail("That session no longer exists.");

  await logAudit("auth.sessions_revoked", "session", sessionId);
  revalidatePath("/settings");
  return ok("Session revoked.");
}

export async function revokeOtherSessionsAction(): Promise<ActionResult> {
  const user = await requireUser();
  const db = await getDb();
  const keepHash = await currentSessionHash();

  const removed = await db
    .delete(sessions)
    .where(and(eq(sessions.userId, user.id), ne(sessions.tokenHash, keepHash)))
    .returning({ id: sessions.id });

  await logAudit("auth.sessions_revoked", "admin_user", user.id, { count: removed.length });
  revalidatePath("/settings");

  return ok(
    removed.length === 0
      ? "No other active sessions."
      : `${removed.length} other session${removed.length === 1 ? "" : "s"} signed out.`,
  );
}

export async function destroyAllSessionsAction(): Promise<ActionResult> {
  const user = await requireUser();
  const count = await destroyAllSessions(user.id);
  await logAudit("auth.sessions_revoked", "admin_user", user.id, { count, all: true });
  revalidatePath("/", "layout");
  redirect("/login");
}
