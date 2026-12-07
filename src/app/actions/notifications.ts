"use server";

import { revalidatePath } from "next/cache";
import { pushSubscriptionSchema, reminderLeadSchema, uuidSchema } from "@/lib/validation";
import { fromUnknownError, fromZodError, type ActionResult } from "@/lib/action-result";
import { requireUserId } from "@/services/auth.service";
import { saveSubscription, setReminder } from "@/services/notifications.service";

export async function savePushSubscriptionAction(subscription: unknown): Promise<ActionResult> {
  const parsed = pushSubscriptionSchema.safeParse(subscription);
  if (!parsed.success) return fromZodError(parsed.error);
  try {
    await saveSubscription(await requireUserId(), parsed.data);
    return { ok: true, data: undefined };
  } catch (error) {
    return fromUnknownError(error);
  }
}

/** lead = minutes before kick-off, or null to turn the reminder off. */
export async function setReminderAction(eventId: string, lead: number | null): Promise<ActionResult> {
  const id = uuidSchema.safeParse(eventId);
  if (!id.success) return fromZodError(id.error);
  const parsedLead = lead === null ? null : reminderLeadSchema.safeParse(lead);
  if (parsedLead && !parsedLead.success) return fromZodError(parsedLead.error);

  try {
    await setReminder(await requireUserId(), id.data, parsedLead ? parsedLead.data : null);
    revalidatePath(`/events/${id.data}`);
    return { ok: true, data: undefined };
  } catch (error) {
    return fromUnknownError(error);
  }
}
