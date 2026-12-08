import "server-only";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { FavoriteCourt } from "@/lib/database.types";
import { isSameCourt, type CourtRef } from "@/lib/courts";
import { DomainError, toDomainError } from "@/services/errors";

export async function listFavoriteCourts(userId: string): Promise<FavoriteCourt[]> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("favorite_courts")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw toDomainError(error, "listFavoriteCourts");
  return data;
}

async function findFavorite(userId: string, court: CourtRef): Promise<FavoriteCourt | null> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("favorite_courts")
    .select("*")
    .eq("user_id", userId)
    .eq("city", court.city)
    .eq("state", court.state);
  if (error) throw toDomainError(error, "findFavorite");
  return data.find((f) => isSameCourt(f, court)) ?? null;
}

/** Whether this court is one of the user's favorites. */
export async function isFavoriteCourt(userId: string, court: CourtRef): Promise<boolean> {
  return (await findFavorite(userId, court)) !== null;
}

/** Adds or removes the court of a racha. Court data comes from the event row, never from the client. */
export async function toggleFavoriteCourt(userId: string, eventId: string): Promise<{ favorite: boolean }> {
  const supabase = await getSupabaseServerClient();
  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("location_name, city, state, latitude, longitude")
    .eq("id", eventId)
    .maybeSingle();
  if (eventError) throw toDomainError(eventError, "toggleFavoriteCourt.event");
  if (!event) throw new DomainError("not_found", "Racha não encontrado.");
  const court: CourtRef = { ...event, name: event.location_name };
  const favorite = await findFavorite(userId, court);

  if (favorite) {
    const { error } = await supabase.from("favorite_courts").delete().eq("id", favorite.id).eq("user_id", userId);
    if (error) throw toDomainError(error, "toggleFavoriteCourt.delete");
    return { favorite: false };
  }

  const { error } = await supabase.from("favorite_courts").insert({
    user_id: userId,
    name: court.name,
    city: court.city,
    state: court.state,
    latitude: court.latitude,
    longitude: court.longitude,
  });
  // 23505: a favorite with this name already exists in the city (e.g. moved pin) — already favorited.
  if (error && error.code !== "23505") throw toDomainError(error, "toggleFavoriteCourt.insert");
  return { favorite: true };
}

export async function removeFavoriteCourt(userId: string, favoriteId: string): Promise<void> {
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase.from("favorite_courts").delete().eq("id", favoriteId).eq("user_id", userId);
  if (error) throw toDomainError(error, "removeFavoriteCourt");
}
