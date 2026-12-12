"use client";

import { useState, useTransition } from "react";
import { BellRing } from "lucide-react";
import { toast } from "sonner";
import { savePushSubscriptionAction } from "@/app/actions/notifications";
import { setNewEventAlertsAction } from "@/app/actions/profile";
import { detectPushSupport, subscribeToPush } from "@/lib/push-client";
import { cn } from "@/lib/cn";

/** Opt-in push when someone creates a racha in the player's city. */
export function NewEventAlertsToggle({ initialEnabled, city }: { initialEnabled: boolean; city: string }) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !enabled;
    startTransition(async () => {
      if (next) {
        const support = detectPushSupport();
        if (support === "ios-needs-install") {
          return void toast.info("No iPhone, adicione o Bora Rachar à Tela de Início para receber avisos.");
        }
        if (support !== "supported") {
          return void toast.error(support === "denied" ? "Notificações bloqueadas no navegador." : "Seu navegador não suporta notificações.");
        }
        try {
          const saved = await savePushSubscriptionAction(await subscribeToPush());
          if (!saved.ok) throw new Error(saved.error);
        } catch {
          return void toast.error("Permita as notificações para receber os avisos.");
        }
      }
      const result = await setNewEventAlertsAction(next);
      if (!result.ok) return void toast.error(result.error);
      setEnabled(next);
      toast.success(next ? `Você vai ser avisado de rachas novos em ${city}.` : "Avisos de racha novo desligados.");
    });
  }

  return (
    <div className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4">
      <span className="grid size-10 place-items-center rounded-2xl bg-brand-soft text-brand">
        <BellRing className="size-5" />
      </span>
      <div className="flex-1">
        <p className="font-semibold">Avisar racha novo</p>
        <p className="text-xs text-muted">Push quando alguém criar um jogo em {city}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label="Avisar racha novo na minha cidade"
        onClick={toggle}
        disabled={pending}
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60",
          enabled ? "bg-brand" : "bg-surface-3",
        )}
      >
        <span
          className={cn(
            "absolute top-1 size-5 rounded-full bg-white shadow transition-transform",
            enabled ? "translate-x-6" : "translate-x-1",
          )}
        />
      </button>
    </div>
  );
}
