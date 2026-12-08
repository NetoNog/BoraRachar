import "server-only";
import { cache } from "react";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { CheckinStatus } from "@/lib/database.types";
import { courtKey, weeklyStreaks, type AchievementStats } from "@/lib/achievements";
import { toDomainError } from "@/services/errors";

export type PlayerProgress = AchievementStats & { currentStreak: number };

type PlayedRow = {
  status: CheckinStatus;
  events: {
    creator_id: string;
    starts_at: string;
    location_name: string;
    city: string;
    latitude: number | null;
    longitude: number | null;
  };
};

/** History behind attendance, streaks and achievements (5 queries in parallel, no N+1). */
export const getPlayerProgress = cache(async (userId: string): Promise<PlayerProgress> => {
  const supabase = await getSupabaseServerClient();
  const now = new Date().toISOString();

  const [played, organized, followers, comments] = await Promise.all([
    supabase
      .from("event_checkins")
      .select("status, events!inner(creator_id, starts_at, ends_at, cancelled_at, location_name, city, latitude, longitude)")
      .eq("user_id", userId)
      .neq("status", "waitlisted")
      .lt("events.ends_at", now)
      .is("events.cancelled_at", null)
      .overrideTypes<PlayedRow[], { merge: false }>(),
    supabase.from("events").select("hype_count").eq("creator_id", userId).lt("ends_at", now).is("cancelled_at", null),
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("followee_id", userId),
    supabase.from("event_comments").select("*", { count: "exact", head: true }).eq("user_id", userId),
  ]);
  if (played.error) throw toDomainError(played.error, "getPlayerProgress.played");
  if (organized.error) throw toDomainError(organized.error, "getPlayerProgress.organized");
  if (followers.error) throw toDomainError(followers.error, "getPlayerProgress.followers");
  if (comments.error) throw toDomainError(comments.error, "getPlayerProgress.comments");

  // Organizers are auto-listed in their own games; count only games they joined as players.
  const joined = played.data.filter((c) => c.events.creator_id !== userId);
  // Any "Cheguei!" (also at your own racha) counts for streaks and courts.
  const arrivals = played.data.filter((c) => c.status === "arrived").map((c) => c.events);
  const streaks = weeklyStreaks(arrivals.map((e) => e.starts_at));

  return {
    finished: joined.length,
    arrived: joined.filter((c) => c.status === "arrived").length,
    organized: organized.data.length,
    hypeReceived: organized.data.reduce((sum, e) => sum + e.hype_count, 0),
    bestStreak: streaks.best,
    currentStreak: streaks.current,
    courts: new Set(arrivals.map(courtKey)).size,
    followers: followers.count ?? 0,
    comments: comments.count ?? 0,
  };
});

export type LeaderboardRow = {
  user_id: string;
  username: string | null;
  avatar_url: string | null;
  total_xp: number;
  level: number;
  rank: number;
};

export async function getCityLeaderboard(city: string, state: string, since: Date): Promise<LeaderboardRow[]> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.rpc("city_leaderboard", {
    p_city: city,
    p_state: state,
    p_since: since.toISOString(),
    p_limit: 20,
  });
  if (error) throw toDomainError(error, "getCityLeaderboard");
  return data;
}
