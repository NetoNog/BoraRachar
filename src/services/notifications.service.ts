import "server-only";
import { getSupabaseAdminClient, getSupabaseServerClient } from "@/lib/supabase/server";
import { googleMapsUrl, wazeUrl } from "@/lib/maps";
import { formatTime } from "@/lib/format";
import { sendPush, type PushPayload, type PushTarget } from "@/lib/push";
import { publicEnv } from "@/lib/env";
import type { ReminderLead } from "@/lib/domain";
import { DomainError, toDomainError } from "@/services/errors";
import { getGameForecast } from "@/services/weather.service";
import { RAIN_ALERT_PERCENT } from "@/lib/weather";

export async function saveSubscription(
  userId: string,
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
): Promise<void> {
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase.rpc("claim_push_subscription", {
    p_endpoint: subscription.endpoint,
    p_p256dh: subscription.keys.p256dh,
    p_auth: subscription.keys.auth,
  });
  if (error) throw toDomainError(error, "saveSubscription");
}

export async function setReminder(userId: string, eventId: string, lead: ReminderLead | null): Promise<void> {
  const supabase = await getSupabaseServerClient();
  if (lead === null) {
    const { error } = await supabase.from("event_reminders").delete().eq("event_id", eventId).eq("user_id", userId);
    if (error) throw toDomainError(error, "setReminder.delete");
    return;
  }
  // Update-then-insert instead of upsert: clients may only UPDATE lead_minutes (column grant).
  const { data: updated, error: updateError } = await supabase
    .from("event_reminders")
    .update({ lead_minutes: lead })
    .eq("event_id", eventId)
    .eq("user_id", userId)
    .select("event_id");
  if (updateError) throw toDomainError(updateError, "setReminder.update");
  if (updated.length > 0) return;

  const { error } = await supabase.from("event_reminders").insert({ event_id: eventId, user_id: userId, lead_minutes: lead });
  if (error?.code === "42501") {
    throw new DomainError("invalid_input", "Confirme presença no racha para ativar o lembrete.");
  }
  if (error) throw toDomainError(error, "setReminder.insert");
}

type ClaimedReminder = {
  event_id: string;
  user_id: string;
  lead_minutes: number;
  events: {
    title: string;
    starts_at: string;
    ends_at: string;
    city: string;
    state: string;
    location_name: string;
    address: string;
    latitude: number | null;
    longitude: number | null;
  } | null;
};

/** Skip reminders for games that already started more than this long ago (e.g. cron outage). */
const STALE_AFTER_START_MS = 15 * 60 * 1000;
/** Outbox messages older than this are dropped instead of delivered late. */
const OUTBOX_MAX_AGE_MS = 6 * 60 * 60 * 1000;

type AdminClient = ReturnType<typeof getSupabaseAdminClient>;
type Message = { userId: string; payload: PushPayload };
type FanOutResult = { sent: number; failed: number; removed: number };

/** Sends each message to every registered device of its user; prunes dead subscriptions. */
async function fanOut(admin: AdminClient, messages: Message[]): Promise<FanOutResult> {
  if (messages.length === 0) return { sent: 0, failed: 0, removed: 0 };

  const userIds = [...new Set(messages.map((m) => m.userId))];
  const { data: subscriptions, error } = await admin
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .in("user_id", userIds);
  if (error) throw toDomainError(error, "fanOut.subscriptions");

  const byUser = new Map<string, (PushTarget & { id: string })[]>();
  for (const s of subscriptions) {
    const list = byUser.get(s.user_id) ?? [];
    list.push(s);
    byUser.set(s.user_id, list);
  }

  const goneIds = new Set<string>();
  let sent = 0;
  let failed = 0;
  await Promise.all(
    messages.flatMap((message) =>
      (byUser.get(message.userId) ?? []).map(async (target) => {
        const result = await sendPush(target, message.payload);
        if (result === "sent") sent += 1;
        else if (result === "gone") goneIds.add(target.id);
        else failed += 1;
      }),
    ),
  );

  if (goneIds.size > 0) {
    const { error: cleanupError } = await admin.from("push_subscriptions").delete().in("id", [...goneIds]);
    if (cleanupError) console.error("[fanOut.cleanup]", cleanupError);
  }
  return { sent, failed, removed: goneIds.size };
}

/**
 * Atomically claims due reminders (UPDATE ... RETURNING, so concurrent runs never
 * double-send), then fans out pushes with Waze/Maps links.
 */
export async function dispatchDueReminders(now: Date = new Date()) {
  const admin = getSupabaseAdminClient();

  const { data: claimed, error } = await admin
    .from("event_reminders")
    .update({ sent_at: now.toISOString() })
    .is("sent_at", null)
    .lte("remind_at", now.toISOString())
    .select("event_id, user_id, lead_minutes, events(title, starts_at, ends_at, city, state, location_name, address, latitude, longitude)")
    .overrideTypes<ClaimedReminder[], { merge: false }>();
  if (error) throw toDomainError(error, "dispatchDueReminders.claim");

  const siteUrl = publicEnv.siteUrl();
  const due = claimed.filter(
    (r) => r.events !== null && new Date(r.events.starts_at).getTime() > now.getTime() - STALE_AFTER_START_MS,
  );

  // One forecast per racha (many players share it); a failure only drops the rain note.
  const rainByEvent = new Map<string, number | null>();
  await Promise.all(
    [...new Map(due.map((r) => [r.event_id, r.events!])).entries()].map(async ([eventId, event]) => {
      rainByEvent.set(eventId, (await getGameForecast(event, now))?.rainChance ?? null);
    }),
  );

  const messages: Message[] = due
    .map((reminder) => {
      const event = reminder.events!;
      const destination = { address: event.address, latitude: event.latitude, longitude: event.longitude };
      const rain = rainByEvent.get(reminder.event_id) ?? null;
      const rainNote = rain !== null && rain >= RAIN_ALERT_PERCENT ? ` 🌧️ ${rain}% de chance de chuva.` : "";
      return {
        userId: reminder.user_id,
        payload: {
          title: `🏀 ${event.title} começa às ${formatTime(event.starts_at)}`,
          body: `${event.location_name} — toque para traçar a rota.${rainNote}`,
          tag: `reminder-${reminder.event_id}`,
          url: `${siteUrl}/events/${reminder.event_id}`,
          wazeUrl: wazeUrl(destination),
          mapsUrl: googleMapsUrl(destination),
        },
      };
    });

  return { claimed: claimed.length, ...(await fanOut(admin, messages)) };
}

type OutboxPayload = { title?: unknown; body?: unknown; path?: unknown; tag?: unknown };

/** Delivers notifications queued by database triggers (cancel, waitlist, new racha, moderation). */
export async function dispatchOutbox(now: Date = new Date()) {
  const admin = getSupabaseAdminClient();

  const { data: claimed, error } = await admin
    .from("notification_outbox")
    .update({ sent_at: now.toISOString() })
    .is("sent_at", null)
    .select("user_id, payload, created_at");
  if (error) throw toDomainError(error, "dispatchOutbox.claim");

  const siteUrl = publicEnv.siteUrl();
  const messages: Message[] = claimed
    .filter((row) => now.getTime() - new Date(row.created_at).getTime() < OUTBOX_MAX_AGE_MS)
    .flatMap((row) => {
      const p = row.payload as OutboxPayload;
      if (typeof p.title !== "string" || typeof p.body !== "string") return [];
      // Paths come from our own triggers; accept internal paths only.
      const path = typeof p.path === "string" && p.path.startsWith("/") && !p.path.startsWith("//") ? p.path : "/";
      return [
        {
          userId: row.user_id,
          payload: {
            title: p.title,
            body: p.body,
            tag: typeof p.tag === "string" ? p.tag : "pickup",
            url: `${siteUrl}${path}`,
          },
        },
      ];
    });

  return { claimed: claimed.length, ...(await fanOut(admin, messages)) };
}

/**
 * Time-based jobs run by the cron before the outbox is drained: closes last
 * month's season (once) and queues Saturday "don't lose your streak" pushes.
 * Both are idempotent in the database.
 */
export async function runScheduledJobs(now: Date = new Date()) {
  const admin = getSupabaseAdminClient();
  const at = now.toISOString();
  const [seasons, streaks] = await Promise.all([
    admin.rpc("close_seasons", { p_now: at }),
    admin.rpc("enqueue_streak_reminders", { p_now: at }),
  ]);
  if (seasons.error) throw toDomainError(seasons.error, "runScheduledJobs.seasons");
  if (streaks.error) throw toDomainError(streaks.error, "runScheduledJobs.streaks");
  return { seasonTrophies: seasons.data, streakReminders: streaks.data };
}
