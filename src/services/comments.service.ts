import "server-only";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { ReportReason } from "@/lib/database.types";
import { toDomainError } from "@/services/errors";

export type WallComment = {
  id: string;
  event_id: string;
  user_id: string;
  body: string;
  created_at: string;
  author: { username: string | null; avatar_url: string | null } | null;
};

export const COMMENT_SELECT = "id, event_id, user_id, body, created_at, author:profiles!event_comments_user_id_fkey(username, avatar_url)" as const;
export const WALL_PAGE_SIZE = 50;

/** Latest comments of a racha, oldest first (hidden ones are filtered by RLS). */
export async function listComments(eventId: string): Promise<WallComment[]> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("event_comments")
    .select(COMMENT_SELECT)
    .eq("event_id", eventId)
    .order("created_at", { ascending: false })
    .limit(WALL_PAGE_SIZE)
    .overrideTypes<WallComment[], { merge: false }>();
  if (error) throw toDomainError(error, "listComments");
  return data.reverse();
}

export async function addComment(userId: string, eventId: string, body: string): Promise<WallComment> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("event_comments")
    .insert({ event_id: eventId, user_id: userId, body })
    .select(COMMENT_SELECT)
    .single()
    .overrideTypes<WallComment, { merge: false }>();
  if (error) throw toDomainError(error, "addComment");
  return data;
}

/** Authors delete their own comments; organizers any comment of their racha (enforced by RLS). */
export async function deleteComment(commentId: string): Promise<boolean> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.from("event_comments").delete().eq("id", commentId).select("id");
  if (error) throw toDomainError(error, "deleteComment");
  return data.length > 0;
}

/** Returns false when the player had already reported this comment. */
export async function reportComment(userId: string, commentId: string, reason: ReportReason): Promise<boolean> {
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase
    .from("comment_reports")
    .insert({ comment_id: commentId, reporter_id: userId, reason });
  if (error?.code === "23505") return false;
  if (error) throw toDomainError(error, "reportComment");
  return true;
}
