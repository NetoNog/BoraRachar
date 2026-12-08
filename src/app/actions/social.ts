"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { commentReportSchema, commentSchema, uuidSchema } from "@/lib/validation";
import { fromUnknownError, fromZodError, type ActionResult } from "@/lib/action-result";
import { requireUserId } from "@/services/auth.service";
import { addComment, deleteComment, reportComment, type WallComment } from "@/services/comments.service";
import { setFollowing } from "@/services/follows.service";

export async function addCommentAction(input: { event_id: string; body: string }): Promise<ActionResult<WallComment>> {
  const parsed = commentSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  try {
    const comment = await addComment(await requireUserId(), parsed.data.event_id, parsed.data.body);
    return { ok: true, data: comment };
  } catch (error) {
    return fromUnknownError(error);
  }
}

export async function deleteCommentAction(commentId: string): Promise<ActionResult<{ deleted: boolean }>> {
  const id = uuidSchema.safeParse(commentId);
  if (!id.success) return fromZodError(id.error);
  try {
    await requireUserId();
    return { ok: true, data: { deleted: await deleteComment(id.data) } };
  } catch (error) {
    return fromUnknownError(error);
  }
}

export async function reportCommentAction(input: {
  comment_id: string;
  reason: string;
}): Promise<ActionResult<{ alreadyReported: boolean }>> {
  const parsed = commentReportSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  try {
    const created = await reportComment(await requireUserId(), parsed.data.comment_id, parsed.data.reason);
    return { ok: true, data: { alreadyReported: !created } };
  } catch (error) {
    return fromUnknownError(error);
  }
}

const followSchema = z.object({ player_id: z.uuid("Jogador inválido"), follow: z.boolean() });

export async function setFollowingAction(input: { player_id: string; follow: boolean }): Promise<ActionResult> {
  const parsed = followSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  try {
    await setFollowing(await requireUserId(), parsed.data.player_id, parsed.data.follow);
    revalidatePath(`/players/${parsed.data.player_id}`);
    revalidatePath("/profile");
    return { ok: true, data: undefined };
  } catch (error) {
    return fromUnknownError(error);
  }
}
