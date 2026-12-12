import "server-only";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { toDomainError } from "@/services/errors";

export type Mission = { mission: string; label: string; progress: number; target: number; reward: number };

/** This week's missions (3, rotating every Monday) with the player's progress. */
export async function getWeeklyMissions(userId: string): Promise<Mission[]> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.rpc("mission_progress", { p_user: userId });
  if (error) throw toDomainError(error, "getWeeklyMissions");
  return data;
}

export type Trophy = { season: string; city: string; state: string; place: number; xp: number };

export async function getTrophies(userId: string): Promise<Trophy[]> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("season_awards")
    .select("season, city, state, place, xp")
    .eq("user_id", userId)
    .order("season", { ascending: false });
  if (error) throw toDomainError(error, "getTrophies");
  return data;
}

/** Links the friend who invited this new player (once; the database checks every rule). */
export async function claimReferral(code: string): Promise<boolean> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.rpc("claim_referral", { p_code: code });
  if (error) throw toDomainError(error, "claimReferral");
  return data;
}
