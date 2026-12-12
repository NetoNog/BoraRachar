"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { profileSchema } from "@/lib/validation";
import { fromUnknownError, fromZodError, type ActionResult } from "@/lib/action-result";
import { getCurrentProfile, requireUserId } from "@/services/auth.service";
import { markTourCompleted, saveProfile, setNewEventAlerts } from "@/services/profile.service";
import { publicEnv } from "@/lib/env";
import { AVATAR_BUCKET, isOwnStorageUrl } from "@/lib/storage";
import { INVITE_CODE_PATTERN, INVITE_COOKIE } from "@/lib/invite";
import { claimReferral } from "@/services/growth.service";

/** New players who came through an invite link: credit the friend (best effort). */
async function claimPendingInvite(): Promise<void> {
  const store = await cookies();
  const code = store.get(INVITE_COOKIE)?.value;
  if (!code) return;
  store.delete(INVITE_COOKIE);
  if (!INVITE_CODE_PATTERN.test(code)) return;
  try {
    await claimReferral(code);
  } catch (error) {
    console.error("[claimPendingInvite]", error);
  }
}

function isOwnAvatarUrl(url: string, userId: string): boolean {
  return isOwnStorageUrl(url, AVATAR_BUCKET, userId, publicEnv.supabaseUrl());
}

export async function saveProfileAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const avatar = formData.get("avatar_url");
  const parsed = profileSchema.safeParse({
    username: formData.get("username"),
    state: formData.get("state"),
    city: formData.get("city"),
    position: formData.get("position"),
    skill_level: formData.get("skill_level"),
    avatar_url: typeof avatar === "string" && avatar ? avatar : undefined,
  });
  if (!parsed.success) return fromZodError(parsed.error);

  let isFirstSetup = false;
  try {
    const userId = await requireUserId();
    const current = await getCurrentProfile();
    isFirstSetup = !current?.onboarding_completed;

    // Accept only avatars uploaded to the user's own folder (or the existing one, e.g. Google).
    const avatarUrl = parsed.data.avatar_url;
    if (avatarUrl && avatarUrl !== current?.avatar_url && !isOwnAvatarUrl(avatarUrl, userId)) {
      return { ok: false, error: "Foto de perfil inválida." };
    }
    await saveProfile(userId, parsed.data);
    if (isFirstSetup) await claimPendingInvite();
  } catch (error) {
    return fromUnknownError(error);
  }

  revalidatePath("/", "layout");
  redirect(isFirstSetup ? "/?tour=1" : "/profile");
}

export async function completeTourAction(): Promise<ActionResult> {
  try {
    await markTourCompleted(await requireUserId());
    return { ok: true, data: undefined };
  } catch (error) {
    return fromUnknownError(error);
  }
}

export async function setNewEventAlertsAction(enabled: boolean): Promise<ActionResult> {
  if (typeof enabled !== "boolean") return { ok: false, error: "Valor inválido." };
  try {
    await setNewEventAlerts(await requireUserId(), enabled);
    revalidatePath("/profile");
    return { ok: true, data: undefined };
  } catch (error) {
    return fromUnknownError(error);
  }
}
