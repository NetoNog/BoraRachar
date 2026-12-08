"use server";

import { revalidatePath } from "next/cache";
import { uuidSchema } from "@/lib/validation";
import { fromUnknownError, fromZodError, type ActionResult } from "@/lib/action-result";
import { requireUserId } from "@/services/auth.service";
import { removeFavoriteCourt, toggleFavoriteCourt } from "@/services/favorites.service";

export async function toggleFavoriteCourtAction(eventId: string): Promise<ActionResult<{ favorite: boolean }>> {
  const id = uuidSchema.safeParse(eventId);
  if (!id.success) return fromZodError(id.error);
  try {
    const result = await toggleFavoriteCourt(await requireUserId(), id.data);
    revalidatePath("/profile");
    return { ok: true, data: result };
  } catch (error) {
    return fromUnknownError(error);
  }
}

export async function removeFavoriteCourtAction(favoriteId: string): Promise<ActionResult> {
  const id = uuidSchema.safeParse(favoriteId);
  if (!id.success) return fromZodError(id.error);
  try {
    await removeFavoriteCourt(await requireUserId(), id.data);
    revalidatePath("/profile");
    return { ok: true, data: undefined };
  } catch (error) {
    return fromUnknownError(error);
  }
}
