import "server-only";
import { cache } from "react";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { CheckinStatus, EventRow, GameFormat, PlayerPosition, SkillLevel } from "@/lib/database.types";
import { FEED_WINDOW_DAYS } from "@/lib/domain";
import { distanceKm, rankByHotness, type LatLng } from "@/lib/ranking";
import type { EventInput, EventUpdateInput } from "@/lib/validation";
import { DomainError, toDomainError } from "@/services/errors";

export type PlayerPreview = {
  user_id: string;
  username: string | null;
  avatar_url: string | null;
  position: PlayerPosition | null;
  skill_level: SkillLevel | null;
  xp: number;
  status: CheckinStatus;
  /** "Cheguei!" confirmed by GPS at the court. */
  verified: boolean;
};

export type FeedEvent = EventRow & {
  creator: { username: string | null; avatar_url: string | null } | null;
  /** Confirmed players (going/arrived), oldest first. */
  attendees: PlayerPreview[];
  viewerHyped: boolean;
  /** Set only when the feed is sorted by distance and the court has coordinates. */
  distanceKm: number | null;
};

export type EventDetail = FeedEvent & {
  waitlist: PlayerPreview[];
  /**
   * Organizer marks by player id (true = "veio", false = "furou"). RLS returns every
   * mark to the organizer and only the viewer's own mark to a player.
   */
  attendance: Record<string, boolean>;
  viewerStatus: CheckinStatus | null;
  /** 1-based position when the viewer is on the waitlist. */
  viewerWaitlistPosition: number | null;
  viewerReminderLead: number | null;
};

const FEED_SELECT = `
  *,
  creator:profiles!events_creator_id_fkey(username, avatar_url),
  event_checkins(user_id, status, verified_arrival, created_at, profiles(username, avatar_url, position, skill_level, xp))
` as const;

type RawEvent = EventRow & {
  creator: { username: string | null; avatar_url: string | null } | null;
  event_checkins: {
    user_id: string;
    status: CheckinStatus;
    verified_arrival: boolean;
    created_at: string;
    profiles: {
      username: string | null;
      avatar_url: string | null;
      position: PlayerPosition;
      skill_level: SkillLevel;
      xp: number;
    } | null;
  }[];
};

function toPreviews(raw: RawEvent["event_checkins"]): PlayerPreview[] {
  return [...raw]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((c) => ({
      user_id: c.user_id,
      username: c.profiles?.username ?? null,
      avatar_url: c.profiles?.avatar_url ?? null,
      position: c.profiles?.position ?? null,
      skill_level: c.profiles?.skill_level ?? null,
      xp: c.profiles?.xp ?? 0,
      status: c.status,
      verified: c.verified_arrival,
    }));
}

function normalize(raw: RawEvent, viewerHyped: boolean, origin: LatLng | null = null): FeedEvent {
  const { event_checkins, ...event } = raw;
  const hasCoords = event.latitude !== null && event.longitude !== null;
  return {
    ...event,
    attendees: toPreviews(event_checkins).filter((p) => p.status !== "waitlisted"),
    viewerHyped,
    distanceKm:
      origin && hasCoords ? distanceKm(origin, { latitude: event.latitude!, longitude: event.longitude! }) : null,
  };
}

export type FeedFilters = {
  city: string;
  state: string;
  format?: GameFormat;
  search?: string;
  /** When set, the feed is sorted by distance from this point. */
  near?: LatLng | null;
};

/**
 * Active public games in the city (running now or starting within FEED_WINDOW_DAYS),
 * ranked by "hot" score (hype cooled by time to kick-off) or by distance.
 * One query + one query for viewer hypes (no N+1).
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
    // Private games are reached by link only, even for players already on them.
    .eq("visibility", "public")
    .is("cancelled_at", null)
    .gt("ends_at", now.toISOString())
    .lte("starts_at", horizon.toISOString())
    .in("event_checkins.status", ["going", "arrived"])
    .order("starts_at", { ascending: true })
    .limit(100)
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
  const events = data.map((e) => normalize(e, hyped.has(e.id), filters.near ?? null));

  if (filters.near) {
    // Courts without coordinates go last, keeping their hot-score order.
    const ranked = rankByHotness(events, now);
    return ranked.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
  }
  return rankByHotness(events, now);
}

async function readEvent(eventId: string): Promise<RawEvent | null> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("events")
    .select(FEED_SELECT)
    .eq("id", eventId)
    .overrideTypes<RawEvent[], { merge: false }>();
  if (error) throw toDomainError(error, "getEventDetail");
  return data[0] ?? null;
}

/**
 * Cached per request: page and generateMetadata share one fetch. Opening the link of a
 * private game grants access to it (the link is the key), then the game is read again.
 */
export const getEventDetail = cache(async (viewerId: string, eventId: string): Promise<EventDetail | null> => {
  const supabase = await getSupabaseServerClient();

  let raw = await readEvent(eventId);
  if (!raw) {
    const { data: exists, error } = await supabase.rpc("grant_event_access", { p_event: eventId });
    if (error) throw toDomainError(error, "getEventDetail.access");
    if (!exists) return null;
    raw = await readEvent(eventId);
    if (!raw) return null;
  }

  const [hypeResult, reminderResult, attendanceResult] = await Promise.all([
    supabase.from("event_hypes").select("event_id").eq("event_id", eventId).eq("user_id", viewerId).maybeSingle(),
    supabase
      .from("event_reminders")
      .select("lead_minutes")
      .eq("event_id", eventId)
      .eq("user_id", viewerId)
      .maybeSingle(),
    supabase.from("event_attendance").select("user_id, present").eq("event_id", eventId),
  ]);
  if (attendanceResult.error) throw toDomainError(attendanceResult.error, "getEventDetail.attendance");

  const everyone = toPreviews(raw.event_checkins);
  const waitlist = everyone.filter((p) => p.status === "waitlisted");
  const viewer = everyone.find((p) => p.user_id === viewerId);
  const position = waitlist.findIndex((p) => p.user_id === viewerId);

  return {
    ...normalize(raw, Boolean(hypeResult.data)),
    waitlist,
    attendance: Object.fromEntries(attendanceResult.data.map((a) => [a.user_id, a.present])),
    viewerStatus: viewer?.status ?? null,
    viewerWaitlistPosition: position >= 0 ? position + 1 : null,
    viewerReminderLead: reminderResult.data?.lead_minutes ?? null,
  };
});

/** Upcoming games the user is on (confirmed or waitlisted) or organizes, including cancelled ones. */
export async function listMyEvents(
  viewerId: string,
): Promise<{ going: FeedEvent[]; waitlisted: FeedEvent[]; organizing: FeedEvent[] }> {
  const supabase = await getSupabaseServerClient();
  const now = new Date().toISOString();

  const { data: checkins, error: checkinsError } = await supabase
    .from("event_checkins")
    .select("event_id, status")
    .eq("user_id", viewerId);
  if (checkinsError) throw toDomainError(checkinsError, "listMyEvents.checkins");

  const ids = checkins.map((c) => c.event_id);
  const orFilter = ids.length ? `creator_id.eq.${viewerId},id.in.(${ids.join(",")})` : `creator_id.eq.${viewerId}`;

  const { data, error } = await supabase
    .from("events")
    .select(FEED_SELECT)
    .or(orFilter)
    .gt("ends_at", now)
    .in("event_checkins.status", ["going", "arrived"])
    .order("starts_at", { ascending: true })
    .limit(5, { referencedTable: "event_checkins" })
    .overrideTypes<RawEvent[], { merge: false }>();
  if (error) throw toDomainError(error, "listMyEvents");

  const statusById = new Map(checkins.map((c) => [c.event_id, c.status]));
  const events = data.map((e) => normalize(e, false));
  const notMine = (e: FeedEvent) => e.creator_id !== viewerId;
  return {
    going: events.filter((e) => notMine(e) && ["going", "arrived"].includes(statusById.get(e.id) ?? "")),
    waitlisted: events.filter((e) => notMine(e) && statusById.get(e.id) === "waitlisted"),
    organizing: events.filter((e) => e.creator_id === viewerId),
  };
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Creates one game, or a weekly series of `repeat_weeks` games sharing a series_id. */
export async function createEvent(creatorId: string, input: EventInput): Promise<string> {
  const supabase = await getSupabaseServerClient();
  const weeks = input.repeat_weeks;
  const seriesId = weeks > 1 ? crypto.randomUUID() : null;
  const firstStart = new Date(input.starts_at).getTime();

  const rows = Array.from({ length: weeks }, (_, week) => ({
    creator_id: creatorId,
    series_id: seriesId,
    title: input.title,
    rules: input.rules || null,
    game_format: input.game_format,
    city: input.city,
    state: input.state,
    location_name: input.location_name,
    address: input.address,
    latitude: input.latitude,
    longitude: input.longitude,
    // UTC week offset keeps the local kick-off time in Brazil (no DST since 2019).
    starts_at: new Date(firstStart + week * WEEK_MS).toISOString(),
    duration_minutes: input.duration_minutes,
    max_players: input.max_players,
    banner_url: input.banner_url,
    skill_level: input.skill_level,
    visibility: input.visibility,
  }));

  const { data, error } = await supabase.from("events").insert(rows).select("id, starts_at");
  if (error) throw toDomainError(error, "createEvent");

  // The organizer is automatically on every game of the series.
  const { error: checkinError } = await supabase
    .from("event_checkins")
    .insert(data.map((e) => ({ event_id: e.id, user_id: creatorId })));
  if (checkinError) console.error("[createEvent.autoCheckin]", checkinError);

  const first = [...data].sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
  if (!first) throw new DomainError("unexpected", "Não foi possível criar o racha.");
  return first.id;
}

async function requireOwnedEvent(userId: string, eventId: string): Promise<EventRow> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.from("events").select("*").eq("id", eventId).maybeSingle();
  if (error) throw toDomainError(error, "requireOwnedEvent");
  if (!data || data.creator_id !== userId) throw new DomainError("not_found", "Racha não encontrado.");
  if (data.cancelled_at) throw new DomainError("event_closed", "Esse racha foi cancelado.");
  return data;
}

/** Edits a single game (city/state stay fixed). Players are notified by DB triggers. */
export async function updateEvent(userId: string, eventId: string, input: EventUpdateInput): Promise<void> {
  const current = await requireOwnedEvent(userId, eventId);
  if (input.banner_url && input.banner_url !== current.banner_url && !input.banner_consent) {
    throw new DomainError("invalid_input", "Confirme que a foto respeita todos os jogadores.");
  }

  const supabase = await getSupabaseServerClient();
  const { error } = await supabase
    .from("events")
    .update({
      title: input.title,
      rules: input.rules || null,
      game_format: input.game_format,
      location_name: input.location_name,
      address: input.address,
      latitude: input.latitude,
      longitude: input.longitude,
      starts_at: input.starts_at,
      duration_minutes: input.duration_minutes,
      max_players: input.max_players,
      banner_url: input.banner_url,
      skill_level: input.skill_level,
      visibility: input.visibility,
    })
    .eq("id", eventId)
    .eq("creator_id", userId);
  if (error) throw toDomainError(error, "updateEvent");
}

/** Cancels one game or this and the following games of its series. Returns how many were cancelled. */
export async function cancelEvent(userId: string, eventId: string, scope: "one" | "series"): Promise<number> {
  const current = await requireOwnedEvent(userId, eventId);
  const supabase = await getSupabaseServerClient();

  let query = supabase
    .from("events")
    .update({ cancelled_at: new Date().toISOString() })
    .eq("creator_id", userId)
    .is("cancelled_at", null);

  query =
    scope === "series" && current.series_id
      ? query.eq("series_id", current.series_id).gte("starts_at", current.starts_at)
      : query.eq("id", eventId);

  const { data, error } = await query.select("id");
  if (error) throw toDomainError(error, "cancelEvent");
  return data.length;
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

export type CheckinResult = { status: CheckinStatus | null; checkinCount: number; waitlistPosition: number | null };

async function readCheckinState(userId: string, eventId: string): Promise<CheckinResult> {
  const supabase = await getSupabaseServerClient();
  const [eventResult, listResult] = await Promise.all([
    supabase.from("events").select("checkin_count").eq("id", eventId).maybeSingle(),
    supabase
      .from("event_checkins")
      .select("user_id, status, created_at")
      .eq("event_id", eventId)
      .order("created_at", { ascending: true }),
  ]);
  if (eventResult.error) throw toDomainError(eventResult.error, "readCheckinState.event");
  if (listResult.error) throw toDomainError(listResult.error, "readCheckinState.list");
  if (!eventResult.data) throw new DomainError("not_found", "Racha não encontrado.");

  const mine = listResult.data.find((c) => c.user_id === userId);
  const waitlist = listResult.data.filter((c) => c.status === "waitlisted");
  const position = waitlist.findIndex((c) => c.user_id === userId);
  return {
    status: mine?.status ?? null,
    checkinCount: eventResult.data.checkin_count,
    waitlistPosition: position >= 0 ? position + 1 : null,
  };
}

/** Joins (confirmed or waitlist, decided by the DB) or leaves a game. */
export async function setCheckin(userId: string, eventId: string, join: boolean): Promise<CheckinResult> {
  const supabase = await getSupabaseServerClient();

  if (join) {
    const { error } = await supabase.from("event_checkins").insert({ event_id: eventId, user_id: userId });
    if (error && error.code !== "23505") throw toDomainError(error, "setCheckin.insert");
  } else {
    const { error } = await supabase.from("event_checkins").delete().eq("event_id", eventId).eq("user_id", userId);
    if (error) throw toDomainError(error, "setCheckin.delete");
  }
  return readCheckinState(userId, eventId);
}

export type DevicePosition = { latitude: number; longitude: number; accuracy: number | null };

/**
 * "Cheguei na quadra": from 30 min before kick-off until the end. The database
 * checks the GPS position against the court (500 m); only verified arrivals earn XP.
 */
export async function markArrived(
  userId: string,
  eventId: string,
  position: DevicePosition | null,
): Promise<CheckinResult & { verified: boolean }> {
  const supabase = await getSupabaseServerClient();
  const { data: verified, error } = await supabase.rpc("mark_arrival", {
    p_event: eventId,
    p_latitude: position?.latitude ?? null,
    p_longitude: position?.longitude ?? null,
    p_accuracy: position?.accuracy ?? null,
  });
  if (error) throw toDomainError(error, "markArrived");
  return { ...(await readCheckinState(userId, eventId)), verified };
}

/**
 * Organizer marks a confirmed player as present ("veio"), absent ("furou") or clears the
 * mark (null). The database enforces the window (kick-off to 48 h after the end), blocks
 * no-shows for GPS-verified arrivals and takes the join XP back from a no-show.
 */
export async function markAttendance(eventId: string, playerId: string, present: boolean | null): Promise<void> {
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase.rpc("mark_attendance", { p_event: eventId, p_user: playerId, p_present: present });
  if (error) throw toDomainError(error, "markAttendance");
}
