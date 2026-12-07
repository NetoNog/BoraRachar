import "server-only";
import { sendNotification, WebPushError } from "web-push";

function vapidDetails() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) {
    throw new Error("Missing VAPID configuration (NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT)");
  }
  return { subject, publicKey, privateKey };
}

/** Payload consumed by public/sw.js (keep both in sync). */
export type PushPayload = {
  title: string;
  body: string;
  tag: string;
  url: string;
  wazeUrl?: string;
  mapsUrl?: string;
};

export type PushTarget = { endpoint: string; p256dh: string; auth: string };

export type SendResult = "sent" | "gone" | "failed";

export async function sendPush(target: PushTarget, payload: PushPayload): Promise<SendResult> {
  try {
    await sendNotification(
      { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
      JSON.stringify(payload),
      { TTL: 60 * 60, urgency: "high", timeout: 10_000, vapidDetails: vapidDetails() },
    );
    return "sent";
  } catch (error) {
    // 404/410: the subscription expired or the user revoked permission.
    if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) return "gone";
    console.error("[sendPush]", error instanceof WebPushError ? error.statusCode : (error as Error).message);
    return "failed";
  }
}
