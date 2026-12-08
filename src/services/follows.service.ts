import "server-only";
import { cache } from "react";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/database.types";
import { DomainError, toDomainError } from "@/services/errors";

export type PublicPlayer = Pick<
  Profile,
  "id" | "username" | "avatar_url" | "city" | "state" | "position" | "skill_level" | "xp" | "created_at"
>;

export const getPlayer = cache(async (playerId: string): Promise<PublicPlayer | null> => {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, avatar_url, city, state, position, skill_level, xp, created_at")
    .eq("id", playerId)
    .eq("onboarding_completed", true)
    .maybeSingle();
  if (error) throw toDomainError(error, "getPlayer");
  return data;
});

export async function getFollowCounts(playerId: string): Promise<{ followers: number; following: number }> {
  const supabase = await getSupabaseServerClient();
  const [followers, following] = await Promise.all([
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("followee_id", playerId),
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", playerId),
  ]);
  if (followers.error) throw toDomainError(followers.error, "getFollowCounts.followers");
  if (following.error) throw toDomainError(following.error, "getFollowCounts.following");
  return { followers: followers.count ?? 0, following: following.count ?? 0 };
}

export async function isFollowing(userId: string, playerId: string): Promise<boolean> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("follows")
    .select("followee_id")
    .eq("follower_id", userId)
    .eq("followee_id", playerId)
    .maybeSingle();
  if (error) throw toDomainError(error, "isFollowing");
  return data !== null;
}

export async function setFollowing(userId: string, playerId: string, follow: boolean): Promise<void> {
  if (userId === playerId) throw new DomainError("invalid_input", "Você não pode seguir a si mesmo.");
  const supabase = await getSupabaseServerClient();
  if (follow) {
    const { error } = await supabase.from("follows").insert({ follower_id: userId, followee_id: playerId });
    // 23505: already following — idempotent.
    if (error && error.code !== "23505") throw toDomainError(error, "setFollowing.insert");
    return;
  }
  const { error } = await supabase.from("follows").delete().eq("follower_id", userId).eq("followee_id", playerId);
  if (error) throw toDomainError(error, "setFollowing.delete");
}
