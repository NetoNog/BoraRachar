"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { eventSchema, eventUpdateSchema, uuidSchema } from "@/lib/validation";
import { fromUnknownError, fromZodError, type ActionResult } from "@/lib/action-result";
import { requireUserId } from "@/services/auth.service";
import {
  cancelEvent,
  createEvent,
  hypeEvent,
  markArrived,
  markAttendance,
  setCheckin,
  updateEvent,
  type CheckinResult,
} from "@/services/events.service";
import { BANNER_BUCKET, isOwnStorageUrl } from "@/lib/storage";
import { publicEnv } from "@/lib/env";

/** Banners must be uploaded to the creator's own folder in our bucket. */
function isAcceptableBanner(url: string | null, userId: string, currentUrl?: string | null): boolean {
  if (!url || url === currentUrl) return true;
  return isOwnStorageUrl(url, BANNER_BUCKET, userId, publicEnv.supabaseUrl());
}

export async function createEventAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = eventSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fromZodError(parsed.error);

  let eventId: string;
  try {
    const userId = await requireUserId();
    if (!isAcceptableBanner(parsed.data.banner_url, userId)) {
      return { ok: false, error: "Banner inválido. Envie a foto novamente." };
    }
    eventId = await createEvent(userId, parsed.data);
  } catch (error) {
    return fromUnknownError(error);
  }
  revalidatePath("/");
  redirect(`/events/${eventId}?created=1`);
}

export async function updateEventAction(
  eventId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const id = uuidSchema.safeParse(eventId);
  if (!id.success) return fromZodError(id.error);
  const parsed = eventUpdateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fromZodError(parsed.error);

  try {
    const userId = await requireUserId();
    const currentBanner = formData.get("current_banner_url");
    if (!isAcceptableBanner(parsed.data.banner_url, userId, typeof currentBanner === "string" ? currentBanner : null)) {
      return { ok: false, error: "Banner inválido. Envie a foto novamente." };
    }
    await updateEvent(userId, id.data, parsed.data);
  } catch (error) {
    return fromUnknownError(error);
  }
  revalidatePath("/", "layout");
  redirect(`/events/${id.data}?updated=1`);
}

const cancelScopeSchema = z.enum(["one", "series"]);

export async function cancelEventAction(eventId: string, scope: string): Promise<ActionResult<{ cancelled: number }>> {
  const id = uuidSchema.safeParse(eventId);
  if (!id.success) return fromZodError(id.error);
  const parsedScope = cancelScopeSchema.safeParse(scope);
  if (!parsedScope.success) return fromZodError(parsedScope.error);

  try {
    const cancelled = await cancelEvent(await requireUserId(), id.data, parsedScope.data);
    revalidatePath("/", "layout");
    return { ok: true, data: { cancelled } };
  } catch (error) {
    return fromUnknownError(error);
  }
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

export async function setCheckinAction(eventId: string, join: boolean): Promise<ActionResult<CheckinResult>> {
  const id = uuidSchema.safeParse(eventId);
  if (!id.success) return fromZodError(id.error);
  try {
    const result = await setCheckin(await requireUserId(), id.data, join);
    revalidatePath(`/events/${id.data}`);
    revalidatePath("/my-games");
    return { ok: true, data: result };
  } catch (error) {
    return fromUnknownError(error);
  }
}

const positionSchema = z
  .object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    accuracy: z.number().nonnegative().nullable(),
  })
  .nullable();

export async function markArrivedAction(
  eventId: string,
  position: { latitude: number; longitude: number; accuracy: number | null } | null,
): Promise<ActionResult<CheckinResult & { verified: boolean }>> {
  const id = uuidSchema.safeParse(eventId);
  if (!id.success) return fromZodError(id.error);
  const parsedPosition = positionSchema.safeParse(position);
  if (!parsedPosition.success) return fromZodError(parsedPosition.error);
  try {
    const result = await markArrived(await requireUserId(), id.data, parsedPosition.data);
    // Layout too: the level-up celebration lives in the app shell.
    revalidatePath("/", "layout");
    return { ok: true, data: result };
  } catch (error) {
    return fromUnknownError(error);
  }
}

const attendanceSchema = z.object({
  eventId: uuidSchema,
  playerId: z.uuid("Jogador inválido"),
  present: z.boolean().nullable(),
});

/** Organizer marks a player as "veio" (true), "furou" (false) or clears the mark (null). */
export async function markAttendanceAction(
  eventId: string,
  playerId: string,
  present: boolean | null,
): Promise<ActionResult> {
  const parsed = attendanceSchema.safeParse({ eventId, playerId, present });
  if (!parsed.success) return fromZodError(parsed.error);
  try {
    await requireUserId();
    await markAttendance(parsed.data.eventId, parsed.data.playerId, parsed.data.present);
    revalidatePath(`/events/${parsed.data.eventId}`);
    revalidatePath(`/players/${parsed.data.playerId}`);
    return { ok: true, data: undefined };
  } catch (error) {
    return fromUnknownError(error);
  }
}
