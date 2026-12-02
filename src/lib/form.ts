import type { FieldValues, Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { ZodTypeAny } from "zod";

/**
 * Schemas that use `.default()` or `z.coerce` have an *input* type that differs
 * from their *output* type (e.g. `unknown` in, `number` out). React Hook Form's
 * `Resolver` generic cannot express that split, so the resolver is bound to the
 * output shape — which is exactly what `handleSubmit` and the server actions
 * receive.
 */
export function zodFormResolver<T extends FieldValues>(schema: ZodTypeAny): Resolver<T> {
  return zodResolver(schema as never) as unknown as Resolver<T>;
}
