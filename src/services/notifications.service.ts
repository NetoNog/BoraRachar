import "server-only";
import { getSupabaseAdminClient, getSupabaseServerClient } from "@/lib/supabase/server";
import { googleMapsUrl, wazeUrl } from "@/lib/maps";
import { formatTime } from "@/lib/format";
import { sendPush, type PushPayload, type PushTarget } from "@/lib/push";
import { publicEnv } from "@/lib/env";
import type { ReminderLead } from "@/lib/domain";
import { DomainError, toDomainError } from "@/services/errors";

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
    location_name: string;
    address: string;
    latitude: number | null;
    longitude: number | null;
  } | null;
};

/** Skip reminders for games that already started more than this long ago (e.g. cron outage). */
const STALE_AFTER_START_MS = 15 * 60 * 1000;

/**
 * Atomically claims due reminders (UPDATE ... RETURNING, so concurrent runs never
 * double-send), then fans out pushes to every device of each user.
 */
export async function dispatchDueReminders(now: Date = new Date()) {
  const admin = getSupabaseAdminClient();

  const { data: claimed, error } = await admin
    .from("event_reminders")
    .update({ sent_at: now.toISOString() })
    .is("sent_at", null)
    .lte("remind_at", now.toISOString())
    .select("event_id, user_id, lead_minutes, events(title, starts_at, location_name, address, latitude, longitude)")
    .overrideTypes<ClaimedReminder[], { merge: false }>();
  if (error) throw toDomainError(error, "dispatchDueReminders.claim");

  const fresh = claimed.filter(
    (r) => r.events !== null && new Date(r.events.starts_at).getTime() > now.getTime() - STALE_AFTER_START_MS,
  );
  if (fresh.length === 0) return { claimed: claimed.length, sent: 0, failed: 0, removed: 0 };

  const userIds = [...new Set(fresh.map((r) => r.user_id))];
  const { data: subscriptions, error: subsError } = await admin
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .in("user_id", userIds);
  if (subsError) throw toDomainError(subsError, "dispatchDueReminders.subscriptions");

  const byUser = new Map<string, (PushTarget & { id: string })[]>();
  for (const s of subscriptions) {
    const list = byUser.get(s.user_id) ?? [];
    list.push(s);
    byUser.set(s.user_id, list);
  }

  const siteUrl = publicEnv.siteUrl();
  const goneIds: string[] = [];
  let sent = 0;
  let failed = 0;

  await Promise.all(
    fresh.flatMap((reminder) => {
      const event = reminder.events!;
      const destination = { address: event.address, latitude: event.latitude, longitude: event.longitude };
      const payload: PushPayload = {
        title: `🏀 ${event.title} começa às ${formatTime(event.starts_at)}`,
        body: `${event.location_name} — toque para traçar a rota.`,
        tag: `reminder-${reminder.event_id}`,
        url: `${siteUrl}/events/${reminder.event_id}`,
        wazeUrl: wazeUrl(destination),
        mapsUrl: googleMapsUrl(destination),
      };
      return (byUser.get(reminder.user_id) ?? []).map(async (target) => {
        const result = await sendPush(target, payload);
        if (result === "sent") sent += 1;
        else if (result === "gone") goneIds.push(target.id);
        else failed += 1;
      });
    }),
  );

  if (goneIds.length > 0) {
    const { error: cleanupError } = await admin.from("push_subscriptions").delete().in("id", goneIds);
    if (cleanupError) console.error("[dispatchDueReminders.cleanup]", cleanupError);
  }

  return { claimed: claimed.length, sent, failed, removed: goneIds.length };
}
