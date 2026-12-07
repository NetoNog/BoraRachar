import "server-only";
import { cache } from "react";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { EventRow, GameFormat } from "@/lib/database.types";
import { FEED_WINDOW_DAYS } from "@/lib/domain";
import type { EventInput } from "@/lib/validation";
import { DomainError, toDomainError } from "@/services/errors";

export type PlayerPreview = { user_id: string; username: string | null; avatar_url: string | null };

export type FeedEvent = EventRow & {
  creator: { username: string | null; avatar_url: string | null } | null;
  attendees: PlayerPreview[];
  viewerHyped: boolean;
};

export type EventDetail = FeedEvent & {
  viewerCheckedIn: boolean;
  viewerReminderLead: number | null;
};

const FEED_SELECT = `
  *,
  creator:profiles!events_creator_id_fkey(username, avatar_url),
  event_checkins(user_id, created_at, profiles(username, avatar_url))
` as const;

type RawEvent = EventRow & {
  creator: { username: string | null; avatar_url: string | null } | null;
  event_checkins: {
    user_id: string;
    created_at: string;
    profiles: { username: string | null; avatar_url: string | null } | null;
  }[];
};

function toPreviews(raw: RawEvent["event_checkins"]): PlayerPreview[] {
  return [...raw]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((c) => ({ user_id: c.user_id, username: c.profiles?.username ?? null, avatar_url: c.profiles?.avatar_url ?? null }));
}

function normalize(raw: RawEvent, viewerHyped: boolean): FeedEvent {
  const { event_checkins, ...event } = raw;
  return { ...event, attendees: toPreviews(event_checkins), viewerHyped };
}

export type FeedFilters = {
  city: string;
  state: string;
  format?: GameFormat;
  search?: string;
};

/**
 * Active games in the city (running now or starting within FEED_WINDOW_DAYS),
 * ranked by hype, then by start time. One query + one query for viewer hypes (no N+1).
 */
export async function listCityFeed(viewerId: string, filters: FeedFilters): Promise<FeedEvent[]> {
  const supabase = await getSupabaseServerClient();
  const now = new Date();
  const horizon = new Date(now.getTime() + FEED_WINDOW_DAYS * 24 * 60 * 60 * 1000);

  let query = supabase
    .from("events")
    .select(FEED_SELECT)
    .eq("state", filters.state)
    .eq("city", filters.city)
    .gt("ends_at", now.toISOString())
    .lte("starts_at", horizon.toISOString())
    .order("hype_count", { ascending: false })
    .order("starts_at", { ascending: true })
    .limit(50)
    .limit(5, { referencedTable: "event_checkins" });

  if (filters.format) query = query.eq("game_format", filters.format);
  if (filters.search) {
    // Strip PostgREST filter metacharacters before building the or() expression.
    const term = filters.search.replace(/[%,()*\\]/g, " ").trim();
    if (term) query = query.or(`title.ilike.%${term}%,location_name.ilike.%${term}%`);
  }

  const { data, error } = await query.overrideTypes<RawEvent[], { merge: false }>();
  if (error) throw toDomainError(error, "listCityFeed");
  if (data.length === 0) return [];

  const { data: hypes, error: hypesError } = await supabase
    .from("event_hypes")
    .select("event_id")
    .eq("user_id", viewerId)
    .in(
      "event_id",
      data.map((e) => e.id),
    );
  if (hypesError) throw toDomainError(hypesError, "listCityFeed.hypes");

  const hyped = new Set(hypes.map((h) => h.event_id));
  return data.map((e) => normalize(e, hyped.has(e.id)));
}

/** Cached per request: page and generateMetadata share one fetch. */
export const getEventDetail = cache(async (viewerId: string, eventId: string): Promise<EventDetail | null> => {
  const supabase = await getSupabaseServerClient();

  const [eventResult, hypeResult, checkinResult, reminderResult] = await Promise.all([
    supabase.from("events").select(FEED_SELECT).eq("id", eventId).overrideTypes<RawEvent[], { merge: false }>(),
    supabase.from("event_hypes").select("event_id").eq("event_id", eventId).eq("user_id", viewerId).maybeSingle(),
    supabase.from("event_checkins").select("event_id").eq("event_id", eventId).eq("user_id", viewerId).maybeSingle(),
    supabase
      .from("event_reminders")
      .select("lead_minutes")
      .eq("event_id", eventId)
      .eq("user_id", viewerId)
      .maybeSingle(),
  ]);

  if (eventResult.error) throw toDomainError(eventResult.error, "getEventDetail");
  const raw = eventResult.data[0];
  if (!raw) return null;

  return {
    ...normalize(raw, Boolean(hypeResult.data)),
    viewerCheckedIn: Boolean(checkinResult.data),
    viewerReminderLead: reminderResult.data?.lead_minutes ?? null,
  };
});

/** Upcoming games the user confirmed or organizes. */
export async function listMyEvents(viewerId: string): Promise<{ going: FeedEvent[]; organizing: FeedEvent[] }> {
  const supabase = await getSupabaseServerClient();
  const now = new Date().toISOString();

  const { data: checkins, error: checkinsError } = await supabase
    .from("event_checkins")
    .select("event_id")
    .eq("user_id", viewerId);
  if (checkinsError) throw toDomainError(checkinsError, "listMyEvents.checkins");

  const goingIds = checkins.map((c) => c.event_id);
  const orFilter = goingIds.length
    ? `creator_id.eq.${viewerId},id.in.(${goingIds.join(",")})`
    : `creator_id.eq.${viewerId}`;

  const { data, error } = await supabase
    .from("events")
    .select(FEED_SELECT)
    .or(orFilter)
    .gt("ends_at", now)
    .order("starts_at", { ascending: true })
    .limit(5, { referencedTable: "event_checkins" })
    .overrideTypes<RawEvent[], { merge: false }>();
  if (error) throw toDomainError(error, "listMyEvents");

  const going = new Set(goingIds);
  const events = data.map((e) => normalize(e, false));
  return {
    going: events.filter((e) => going.has(e.id)),
    organizing: events.filter((e) => e.creator_id === viewerId),
  };
}

export async function createEvent(creatorId: string, input: EventInput): Promise<string> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("events")
    .insert({
      creator_id: creatorId,
      title: input.title,
      rules: input.rules || null,
      game_format: input.game_format,
      city: input.city,
      state: input.state,
      location_name: input.location_name,
      address: input.address,
      latitude: input.latitude,
      longitude: input.longitude,
      starts_at: input.starts_at,
      duration_minutes: input.duration_minutes,
      max_players: input.max_players,
      banner_url: input.banner_url,
    })
    .select("id")
    .single();
  if (error) throw toDomainError(error, "createEvent");

  // The organizer is automatically on the list.
  const { error: checkinError } = await supabase
    .from("event_checkins")
    .insert({ event_id: data.id, user_id: creatorId });
  if (checkinError) console.error("[createEvent.autoCheckin]", checkinError);

  return data.id;
}

/** One hype per user per event (PK). Returns the fresh count. Idempotent. */
export async function hypeEvent(userId: string, eventId: string): Promise<{ hypeCount: number }> {
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase.from("event_hypes").insert({ event_id: eventId, user_id: userId });
  // 23505 = unique_violation: the user already hyped this event — not an error for the UI.
  if (error && error.code !== "23505") throw toDomainError(error, "hypeEvent");

  const { data, error: readError } = await supabase.from("events").select("hype_count").eq("id", eventId).single();
  if (readError) throw toDomainError(readError, "hypeEvent.read");
  return { hypeCount: data.hype_count };
}

export async function setCheckin(
  userId: string,
  eventId: string,
  going: boolean,
): Promise<{ checkinCount: number }> {
  const supabase = await getSupabaseServerClient();

  if (going) {
    const { error } = await supabase.from("event_checkins").insert({ event_id: eventId, user_id: userId });
    if (error && error.code !== "23505") throw toDomainError(error, "setCheckin.insert");
  } else {
    const { error } = await supabase.from("event_checkins").delete().eq("event_id", eventId).eq("user_id", userId);
    if (error) throw toDomainError(error, "setCheckin.delete");
  }

  const { data, error } = await supabase.from("events").select("checkin_count").eq("id", eventId).maybeSingle();
  if (error) throw toDomainError(error, "setCheckin.read");
  if (!data) throw new DomainError("not_found", "Racha não encontrado.");
  return { checkinCount: data.checkin_count };
}
