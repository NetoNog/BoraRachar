import "server-only";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { MediaReportInput } from "@/lib/validation";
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
