import { and, eq, gte } from "drizzle-orm";
import { getDb } from "@/db";
import { loginAttempts } from "@/db/schema";

export const LOGIN_WINDOW_MINUTES = 15;
export const LOGIN_MAX_FAILURES = 5;

export type RateLimitStatus = {
  allowed: boolean;
  remainingAttempts: number;
  retryAfterSeconds: number;
};

function windowStart(): Date {
  return new Date(Date.now() - LOGIN_WINDOW_MINUTES * 60 * 1000);
}

/**
 * Durable, database-backed login throttling (§3.2). Counting persisted rows
 * means the limit survives restarts and works across serverless instances,
 * unlike an in-memory map.
 */
export async function checkLoginRateLimit(identifier: string): Promise<RateLimitStatus> {
  const key = identifier.trim().toLowerCase();
  if (!key) {
    return { allowed: true, remainingAttempts: LOGIN_MAX_FAILURES, retryAfterSeconds: 0 };
  }

  let failures = 0;
  try {
    const db = await getDb();
    const rows = await db
      .select({ id: loginAttempts.id })
      .from(loginAttempts)
      .where(
        and(
          eq(loginAttempts.identifier, key),
          eq(loginAttempts.success, false),
          gte(loginAttempts.createdAt, windowStart()),
        ),
      );
    failures = rows.length;
  } catch {
    return { allowed: true, remainingAttempts: LOGIN_MAX_FAILURES, retryAfterSeconds: 0 };
  }

  const remaining = LOGIN_MAX_FAILURES - failures;
  if (remaining > 0) {
    return { allowed: true, remainingAttempts: remaining, retryAfterSeconds: 0 };
  }

  // Locked out — tell the user how long to wait.
  let retryAfterSeconds = LOGIN_WINDOW_MINUTES * 60;
  try {
    const db = await getDb();
    const oldest = await db
      .select({ createdAt: loginAttempts.createdAt })
      .from(loginAttempts)
      .where(
        and(
          eq(loginAttempts.identifier, key),
          eq(loginAttempts.success, false),
          gte(loginAttempts.createdAt, windowStart()),
        ),
      )
      .orderBy(loginAttempts.createdAt)
      .limit(1);

    if (oldest[0]) {
      retryAfterSeconds = Math.max(
        1,
        Math.ceil(
          (oldest[0].createdAt.getTime() + LOGIN_WINDOW_MINUTES * 60 * 1000 - Date.now()) / 1000,
        ),
      );
    }
  } catch {
    /* keep the default */
  }

  return { allowed: false, remainingAttempts: 0, retryAfterSeconds };
}

export async function recordLoginAttempt(
  identifier: string,
  success: boolean,
  ip: string | null,
): Promise<void> {
  try {
    const db = await getDb();
    await db.insert(loginAttempts).values({
      identifier: identifier.trim().toLowerCase(),
      success,
      ip,
    });
  } catch {
    /* ignore */
  }
}

