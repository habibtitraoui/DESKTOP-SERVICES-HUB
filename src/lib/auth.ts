import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { adminUsers, sessions } from "@/db/schema";

export const SESSION_COOKIE = "dsh_session";
const TOKEN_BYTES = 32;

export type SessionUser = {
  id: string;
  username: string;
  email: string;
  createdAt: string;
  lastLoginAt: string | null;
};

export type SessionRow = {
  id: string;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
  current: boolean;
};

/** Idle session lifetime, configurable through SESSION_TTL_HOURS (spec §3.2). */
export function sessionTtlMs(): number {
  const raw = Number.parseInt(process.env.SESSION_TTL_HOURS ?? "12", 10);
  const hours = Number.isFinite(raw) && raw > 0 ? raw : 12;
  return hours * 60 * 60 * 1000;
}

export function sessionTtlHours(): number {
  return Math.round(sessionTtlMs() / 3_600_000);
}

/**
 * Only the SHA-256 digest of the opaque session token is stored, so a database
 * leak cannot be replayed as a valid session.
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function cookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  };
}

export async function createSession(userId: string, userAgent?: string | null): Promise<void> {
  const token = randomBytes(TOKEN_BYTES).toString("base64url");
  const expiresAt = new Date(Date.now() + sessionTtlMs());
  const db = await getDb();

  await db.insert(sessions).values({
    userId,
    tokenHash: hashToken(token),
    userAgent: userAgent ? userAgent.slice(0, 300) : null,
    expiresAt,
  });

  const store = await cookies();
  store.set(SESSION_COOKIE, token, cookieOptions(expiresAt));
}

function toSessionUser(user: {
  id: string;
  username: string;
  email: string;
  createdAt: Date;
  lastLoginAt: Date | null;
}): SessionUser {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
  };
}

/** Resolves the signed-in administrator from the session cookie, or null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const db = await getDb();
    const session = await db.query.sessions.findFirst({
      where: eq(sessions.tokenHash, hashToken(token)),
      with: { user: true },
    });

    if (!session) return null;

    if (session.expiresAt.getTime() <= Date.now()) {
      await db.delete(sessions).where(eq(sessions.id, session.id)).catch(() => undefined);
      return null;
    }

    return toSessionUser(session.user);
  } catch {
    return null;
  }
}

/** Guard for every protected route: redirects to /login when signed out. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function destroyCurrentSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;

  if (token) {
    try {
      const db = await getDb();
      await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
    } catch {
      /* ignore */
    }
  }
  store.delete(SESSION_COOKIE);
}

export async function destroyAllSessions(userId: string): Promise<number> {
  const db = await getDb();
  const result = await db.delete(sessions).where(eq(sessions.userId, userId)).returning({ id: sessions.id });
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  return result.length;
}

export async function listSessions(userId: string): Promise<SessionRow[]> {
  const store = await cookies();
  const currentHash = hashToken(store.get(SESSION_COOKIE)?.value ?? "");
  const db = await getDb();
  const rows = await db
    .select()
    .from(sessions)
    .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, new Date())))
    .orderBy(sessions.createdAt);

  return rows
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((row) => ({
      id: row.id,
      userAgent: row.userAgent,
      createdAt: row.createdAt.toISOString(),
      expiresAt: row.expiresAt.toISOString(),
      current: row.tokenHash === currentHash,
    }));
}

export async function revokeSession(sessionId: string, userId: string): Promise<boolean> {
  const db = await getDb();
  const result = await db
    .delete(sessions)
    .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)))
    .returning({ id: sessions.id });
  return result.length > 0;
}


/** True once at least one administrator account exists. */
export async function isSetupComplete(): Promise<boolean> {
  try {
    const db = await getDb();
    const rows = await db.select({ id: adminUsers.id }).from(adminUsers).limit(1);
    return rows.length > 0;
  } catch {
    return false;
  }
}

/** Case-insensitive lookup by username or email. */
export async function findAdminByIdentifier(identifier: string) {
  const key = identifier.trim().toLowerCase();
  if (!key) return null;
  const db = await getDb();
  const rows = await db
    .select()
    .from(adminUsers)
    .where(
      or(
        sql`lower(${adminUsers.username}) = ${key}`,
        sql`lower(${adminUsers.email}) = ${key}`,
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

/** Best-effort client metadata, used for the audit log and login throttling. */
export async function clientHints(): Promise<{ userAgent: string | null; ip: string | null }> {
  try {
    const h = await headers();
    return {
      userAgent: h.get("user-agent"),
      ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? null,
    };
  } catch {
    return { userAgent: null, ip: null };
  }
}
