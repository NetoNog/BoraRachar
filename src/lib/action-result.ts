import { z } from "zod";
import { DomainError } from "@/services/errors";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export function fromZodError(error: z.ZodError): ActionResult<never> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    fieldErrors[key] ??= issue.message;
  }
  return { ok: false, error: "Confira os campos destacados.", fieldErrors };
}

/** Converts thrown errors into a safe result; unknown errors never leak details. */
export function fromUnknownError(error: unknown): ActionResult<never> {
  if (error instanceof DomainError) return { ok: false, error: error.message };
  console.error("[action]", error);
  return { ok: false, error: "Algo deu errado. Tente novamente." };
}
