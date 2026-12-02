import { getDb } from "@/db";
import { auditLogs } from "@/db/schema";

/**
 * Best-effort audit trail (§13.1 `audit_logs`). Never throws — auditing must
 * not break a mutation that already succeeded.
 */
export async function logAudit(
  action: string,
  entityType?: string | null,
  entityId?: string | null,
  details?: Record<string, unknown> | string | null,
): Promise<void> {
  try {
    const db = await getDb();
    await db.insert(auditLogs).values({
      action,
      entityType: entityType ?? null,
      entityId: entityId ?? null,
      details:
        details === null || details === undefined
          ? null
          : typeof details === "string"
            ? details
            : JSON.stringify(details),
    });
  } catch {
    /* ignore */
  }
}
