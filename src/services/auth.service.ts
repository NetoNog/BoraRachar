import "server-only";
import { cache } from "react";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/database.types";
import { DomainError } from "@/services/errors";

/** Verified user id from the JWT (cached per request). */
export const getCurrentUserId = cache(async (): Promise<string | null> => {
  const supabase = await getSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims?.sub ?? null;
});

export async function requireUserId(): Promise<string> {
  const userId = await getCurrentUserId();
  if (!userId) throw new DomainError("unauthenticated", "Faça login para continuar.");
  return userId;
}

export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const userId = await getCurrentUserId();
  if (!userId) return null;
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) {
    console.error("[getCurrentProfile]", error);
    return null;
  }
  return data;
});
