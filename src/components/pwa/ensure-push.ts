"use client";

import { toast } from "sonner";
import { savePushSubscriptionAction } from "@/app/actions/notifications";
import { detectPushSupport, subscribeToPush } from "@/lib/push-client";

/**
 * Best effort: asks for notification permission and registers this device.
 * Returns false when the device can't receive push; callers still save their change.
 */
export async function ensurePush(): Promise<boolean> {
  const support = detectPushSupport();
  if (support === "ios-needs-install") {
    toast.info("No iPhone, adicione o Bora Rachar à Tela de Início para receber avisos.");
    return false;
  }
  if (support !== "supported") return false;
  try {
    const saved = await savePushSubscriptionAction(await subscribeToPush());
    return saved.ok;
  } catch {
    return false;
  }
}
