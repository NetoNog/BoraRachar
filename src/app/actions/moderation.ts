"use server";

import { revalidatePath } from "next/cache";
import { mediaReportSchema } from "@/lib/validation";
import { fromUnknownError, fromZodError, type ActionResult } from "@/lib/action-result";
import { requireUserId } from "@/services/auth.service";
import { reportMedia } from "@/services/moderation.service";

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
