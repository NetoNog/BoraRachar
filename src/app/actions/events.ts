"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eventSchema, uuidSchema } from "@/lib/validation";
import { fromUnknownError, fromZodError, type ActionResult } from "@/lib/action-result";
import { requireUserId } from "@/services/auth.service";
import { createEvent, hypeEvent, setCheckin } from "@/services/events.service";
import { BANNER_BUCKET, isOwnStorageUrl } from "@/lib/storage";
import { publicEnv } from "@/lib/env";

export async function createEventAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = eventSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fromZodError(parsed.error);

  let eventId: string;
  try {
    const userId = await requireUserId();
    // Banners must be uploaded to the creator's own folder in our bucket.
    const banner = parsed.data.banner_url;
    if (banner && !isOwnStorageUrl(banner, BANNER_BUCKET, userId, publicEnv.supabaseUrl())) {
      return { ok: false, error: "Banner inválido. Envie a foto novamente." };
    }
    eventId = await createEvent(userId, parsed.data);
  } catch (error) {
    return fromUnknownError(error);
  }
  revalidatePath("/");
  redirect(`/events/${eventId}?created=1`);
}

export async function hypeEventAction(eventId: string): Promise<ActionResult<{ hypeCount: number }>> {
  const id = uuidSchema.safeParse(eventId);
  if (!id.success) return fromZodError(id.error);
  try {
    const result = await hypeEvent(await requireUserId(), id.data);
    revalidatePath("/");
    return { ok: true, data: result };
  } catch (error) {
    return fromUnknownError(error);
  }
}

export async function setCheckinAction(
  eventId: string,
  going: boolean,
): Promise<ActionResult<{ checkinCount: number }>> {
  const id = uuidSchema.safeParse(eventId);
  if (!id.success) return fromZodError(id.error);
  try {
    const result = await setCheckin(await requireUserId(), id.data, going);
    revalidatePath(`/events/${id.data}`);
    revalidatePath("/my-games");
    return { ok: true, data: result };
  } catch (error) {
    return fromUnknownError(error);
  }
}
