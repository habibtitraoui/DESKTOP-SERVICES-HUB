import type { ZodError } from "zod";

export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string>; data?: T };

export type FormState = {
  ok: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
  remainingAttempts?: number;
  retryAfterSeconds?: number;
} | null;

/** Flattens a ZodError into a `{ fieldName: message }` map for react-hook-form. */
export function fieldErrorsOf(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".") || "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export const ok = <T>(message?: string, data?: T): ActionResult<T> => ({ ok: true, message, data });
export const fail = <T>(error: string, fieldErrors?: Record<string, string>): ActionResult<T> => ({
  ok: false,
  error,
  fieldErrors,
});
