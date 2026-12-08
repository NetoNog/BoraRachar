"use server";

import { revalidatePath } from "next/cache";
import { mediaReportSchema } from "@/lib/validation";
import { fromUnknownError, fromZodError, type ActionResult } from "@/lib/action-result";
import { requireUserId } from "@/services/auth.service";
import { reportMedia, resolveReportedMedia } from "@/services/moderation.service";
import { z } from "zod";

export async function reportMediaAction(input: unknown): Promise<ActionResult<{ alreadyReported: boolean }>> {
  const parsed = mediaReportSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  try {
    const result = await reportMedia(await requireUserId(), parsed.data);
    // A report may have taken the photo down: refresh every screen that shows it.
    revalidatePath("/", "layout");
    return { ok: true, data: result };
  } catch (error) {
    return fromUnknownError(error);
  }
}

const resolveSchema = z.object({ mediaUrl: z.url().max(500), action: z.enum(["remove", "restore"]) });

/** Admin only: the RPC rejects anyone without profiles.is_admin. */
export async function resolveMediaAction(mediaUrl: string, action: string): Promise<ActionResult> {
  const parsed = resolveSchema.safeParse({ mediaUrl, action });
  if (!parsed.success) return fromZodError(parsed.error);
  try {
    await resolveReportedMedia(parsed.data.mediaUrl, parsed.data.action);
    revalidatePath("/", "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    return fromUnknownError(error);
  }
}
