"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fromUnknownError, fromZodError, type ActionResult } from "@/lib/action-result";
import { requireUserId } from "@/services/auth.service";
import { deleteAccount, updatePrivacy } from "@/services/account.service";
import { DELETE_CONFIRMATION } from "@/lib/domain";

const privacySchema = z.object({ hide_from_ranking: z.boolean(), hide_follows: z.boolean() });

export async function updatePrivacyAction(input: {
  hide_from_ranking: boolean;
  hide_follows: boolean;
}): Promise<ActionResult> {
  const parsed = privacySchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  try {
    await updatePrivacy(await requireUserId(), parsed.data);
    revalidatePath("/", "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    return fromUnknownError(error);
  }
}

const deleteSchema = z.object({
  confirmation: z.literal(DELETE_CONFIRMATION, `Digite ${DELETE_CONFIRMATION} para confirmar`),
});

export async function deleteAccountAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = deleteSchema.safeParse({ confirmation: formData.get("confirmation") });
  if (!parsed.success) return fromZodError(parsed.error);
  try {
    await deleteAccount(await requireUserId());
  } catch (error) {
    return fromUnknownError(error);
  }
  redirect("/login?deleted=1");
}
