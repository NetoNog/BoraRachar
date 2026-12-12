import "server-only";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { AVATAR_BUCKET, BANNER_BUCKET } from "@/lib/storage";
import { DomainError, toDomainError } from "@/services/errors";

export type PrivacySettings = { hide_from_ranking: boolean; hide_follows: boolean };

export async function updatePrivacy(userId: string, settings: PrivacySettings): Promise<void> {
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase.from("profiles").update(settings).eq("id", userId);
  if (error) throw toDomainError(error, "updatePrivacy");
}

const BUCKETS = [AVATAR_BUCKET, BANNER_BUCKET] as const;
const PAGE = 1000;

/** Paths of every file the user uploaded (own folder in each bucket). */
async function listOwnFiles(userId: string): Promise<{ bucket: string; path: string }[]> {
  const supabase = await getSupabaseServerClient();
  const files: { bucket: string; path: string }[] = [];
  for (const bucket of BUCKETS) {
    for (let offset = 0; ; offset += PAGE) {
      const { data, error } = await supabase.storage.from(bucket).list(userId, { limit: PAGE, offset });
      if (error) throw new DomainError("unexpected", "Não foi possível listar suas fotos. Tente novamente.");
      files.push(...data.filter((f) => f.id !== null).map((f) => ({ bucket, path: `${userId}/${f.name}` })));
      if (data.length < PAGE) break;
    }
  }
  return files;
}

/**
 * LGPD export: everything stored about the user that their own session can read
 * (RLS keeps it to their data), as one JSON document.
 */
export async function exportMyData(userId: string): Promise<Record<string, unknown>> {
  const supabase = await getSupabaseServerClient();
  const [
    profile,
    events,
    checkins,
    hypes,
    comments,
    following,
    followers,
    favorites,
    reminders,
    devices,
    xp,
    trophies,
    mediaReports,
    commentReports,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).single(),
    supabase.from("events").select("*").eq("creator_id", userId),
    supabase.from("event_checkins").select("*").eq("user_id", userId),
    supabase.from("event_hypes").select("*").eq("user_id", userId),
    supabase.from("event_comments").select("id, event_id, body, created_at").eq("user_id", userId),
    supabase.from("follows").select("followee_id, created_at").eq("follower_id", userId),
    supabase.from("follows").select("follower_id, created_at").eq("followee_id", userId),
    supabase.from("favorite_courts").select("*").eq("user_id", userId),
    supabase.from("event_reminders").select("*").eq("user_id", userId),
    // Device push endpoints only, without the encryption keys.
    supabase.from("push_subscriptions").select("id, endpoint, created_at").eq("user_id", userId),
    supabase.from("xp_events").select("kind, ref, points, created_at").eq("user_id", userId),
    supabase.from("season_awards").select("*").eq("user_id", userId),
    supabase.from("media_reports").select("*").eq("reporter_id", userId),
    supabase.from("comment_reports").select("*").eq("reporter_id", userId),
  ]);

  const results = {
    profile,
    events,
    checkins,
    hypes,
    comments,
    following,
    followers,
    favorites,
    reminders,
    devices,
    xp,
    trophies,
    mediaReports,
    commentReports,
  };
  const data: Record<string, unknown> = {};
  for (const [key, result] of Object.entries(results)) {
    if (result.error) throw toDomainError(result.error, `exportMyData.${key}`);
    data[key] = result.data;
  }

  const { data: auth } = await supabase.auth.getUser();
  return {
    exportedAt: new Date().toISOString(),
    account: { id: userId, email: auth.user?.email ?? null, createdAt: auth.user?.created_at ?? null },
    ...data,
    files: await listOwnFiles(userId),
  };
}

/**
 * Deletes the photos the user uploaded, then the account. Everything else
 * owned by the profile is removed by the database (on delete cascade).
 */
export async function deleteAccount(userId: string): Promise<void> {
  const supabase = await getSupabaseServerClient();
  const files = await listOwnFiles(userId);
  for (const bucket of BUCKETS) {
    const paths = files.filter((f) => f.bucket === bucket).map((f) => f.path);
    if (paths.length === 0) continue;
    const { error } = await supabase.storage.from(bucket).remove(paths);
    if (error) throw new DomainError("unexpected", "Não foi possível apagar suas fotos. Tente novamente.");
  }

  const { error } = await supabase.rpc("delete_my_account");
  if (error) throw toDomainError(error, "deleteAccount");
  // The user no longer exists: just clear the session cookies.
  await supabase.auth.signOut({ scope: "local" });
}
