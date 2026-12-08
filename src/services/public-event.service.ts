import "server-only";
import { cache } from "react";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { PublicEvent } from "@/lib/database.types";
import { toDomainError } from "@/services/errors";

/**
 * Minimal, login-free projection of a racha for shared links and link previews.
 * Backed by a SECURITY DEFINER RPC that only exposes card fields.
 */
export const getPublicEvent = cache(async (eventId: string): Promise<PublicEvent | null> => {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_public_event", { p_id: eventId });
  if (error) throw toDomainError(error, "getPublicEvent");
  return data[0] ?? null;
});
