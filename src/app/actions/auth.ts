"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { fromZodError, type ActionResult } from "@/lib/action-result";

const credentialsSchema = z.object({
  email: z.email("E-mail inválido").trim().toLowerCase(),
  password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres").max(72),
});

function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "/";
  // Only allow internal paths to avoid open redirects.
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export async function signInWithPassword(
  _prev: ActionResult<{ needsConfirmation?: boolean }> | null,
  formData: FormData,
): Promise<ActionResult<{ needsConfirmation?: boolean }>> {
  const parsed = credentialsSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await getSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    const message = error.code === "email_not_confirmed" ? "Confirme seu e-mail antes de entrar." : "E-mail ou senha incorretos.";
    return { ok: false, error: message };
  }
  redirect(safeNext(formData.get("next")));
}

export async function signUpWithPassword(
  _prev: ActionResult<{ needsConfirmation?: boolean }> | null,
  formData: FormData,
): Promise<ActionResult<{ needsConfirmation?: boolean }>> {
  const parsed = credentialsSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: { emailRedirectTo: `${publicEnv.siteUrl()}/auth/callback?next=/onboarding` },
  });
  if (error) {
    const message = error.code === "user_already_exists" ? "Já existe uma conta com esse e-mail." : "Não foi possível criar a conta.";
    return { ok: false, error: message };
  }
  // With email confirmation enabled there is no session yet.
  if (!data.session) return { ok: true, data: { needsConfirmation: true } };
  redirect("/onboarding");
}

export async function signInWithGoogle(formData: FormData): Promise<void> {
  const supabase = await getSupabaseServerClient();
  const next = safeNext(formData.get("next"));
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${publicEnv.siteUrl()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect("/login?error=oauth");
  redirect(data.url);
}

export async function signOut(): Promise<void> {
  const supabase = await getSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}
