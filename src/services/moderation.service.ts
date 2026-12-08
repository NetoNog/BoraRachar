import "server-only";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { MediaReportInput } from "@/lib/validation";
import type { ReportedMedia } from "@/lib/database.types";
import { toDomainError } from "@/services/errors";

/**
 * Files a report. Database triggers validate it (current photo, not your own)
 * and take the photo down once enough distinct players reported it.
 * Idempotent: reporting the same photo twice is not an error.
 */
export async function reportMedia(reporterId: string, input: MediaReportInput): Promise<{ alreadyReported: boolean }> {
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase.from("media_reports").insert({
    reporter_id: reporterId,
    target_type: input.target_type,
    target_id: input.target_id,
    media_url: input.media_url,
    reason: input.reason,
    details: input.details,
  });
  if (error?.code === "23505") return { alreadyReported: true };
  if (error) throw toDomainError(error, "reportMedia");
  return { alreadyReported: false };
}

/** Admin queue. The RPC itself rejects non-admins (assert_admin). */
export async function listReportedMedia(): Promise<ReportedMedia[]> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_list_reported_media");
  if (error) throw toDomainError(error, "listReportedMedia");
  return data;
}

export async function resolveReportedMedia(mediaUrl: string, action: "remove" | "restore"): Promise<void> {
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase.rpc("admin_resolve_media", { p_url: mediaUrl, p_action: action });
  if (error) throw toDomainError(error, "resolveReportedMedia");
}
