import "server-only";
import { cache } from "react";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { CheckinStatus } from "@/lib/database.types";
import { courtKey, weeklyStreaks, type AchievementStats } from "@/lib/achievements";
import type { Reliability } from "@/lib/reliability";
import { toDomainError } from "@/services/errors";

export type PlayerProgress = AchievementStats & { currentStreak: number };

type PlayedRow = {
  status: CheckinStatus;
  verified_arrival: boolean;
  events: {
    creator_id: string;
    starts_at: string;
    location_name: string;
    city: string;
    latitude: number | null;
    longitude: number | null;
  };
};

/** Invited friends who already checked in at a court (verified). */
async function countReferrals(userId: string): Promise<number> {
  const supabase = await getSupabaseServerClient();
  const { data: invited, error } = await supabase.from("profiles").select("id").eq("referred_by", userId);
  if (error) throw toDomainError(error, "countReferrals.invited");
  if (invited.length === 0) return 0;
  const { data: played, error: playedError } = await supabase
    .from("event_checkins")
    .select("user_id")
    .eq("verified_arrival", true)
    .in(
      "user_id",
      invited.map((p) => p.id),
    );
  if (playedError) throw toDomainError(playedError, "countReferrals.played");
  return new Set(played.map((c) => c.user_id)).size;
}

/** History behind attendance, streaks and achievements (queries in parallel, no N+1). */
export const getPlayerProgress = cache(async (userId: string): Promise<PlayerProgress> => {
  const supabase = await getSupabaseServerClient();
  const now = new Date().toISOString();

  const [played, organized, followers, comments, referrals] = await Promise.all([
    supabase
      .from("event_checkins")
      .select("status, verified_arrival, events!inner(creator_id, starts_at, ends_at, cancelled_at, location_name, city, latitude, longitude)")
      .eq("user_id", userId)
      .neq("status", "waitlisted")
      .lt("events.ends_at", now)
      .is("events.cancelled_at", null)
      .overrideTypes<PlayedRow[], { merge: false }>(),
    supabase.from("events").select("hype_count").eq("creator_id", userId).lt("ends_at", now).is("cancelled_at", null),
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("followee_id", userId),
    supabase.from("event_comments").select("*", { count: "exact", head: true }).eq("user_id", userId),
    countReferrals(userId),
  ]);
  if (played.error) throw toDomainError(played.error, "getPlayerProgress.played");
  if (organized.error) throw toDomainError(organized.error, "getPlayerProgress.organized");
  if (followers.error) throw toDomainError(followers.error, "getPlayerProgress.followers");
  if (comments.error) throw toDomainError(comments.error, "getPlayerProgress.comments");

  // Organizers are auto-listed in their own games; count only games they joined as players.
  const joined = played.data.filter((c) => c.events.creator_id !== userId);
  // GPS-verified "Cheguei!" (also at your own racha) count for streaks and courts.
  const arrivals = played.data.filter((c) => c.status === "arrived" && c.verified_arrival).map((c) => c.events);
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
    referrals,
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

/** Show-up record across every game, private ones included (counts only, no game details). */
export const getReliability = cache(async (userId: string): Promise<Reliability> => {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.rpc("player_reliability", { p_user: userId });
  if (error) throw toDomainError(error, "getReliability");
  const row = data[0];
  return { counted: row?.counted ?? 0, noShows: row?.no_shows ?? 0 };
});
