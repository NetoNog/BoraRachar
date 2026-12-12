"use client";

import { useState, useTransition } from "react";
import { Bell, BellOff } from "lucide-react";
import { toast } from "sonner";
import { savePushSubscriptionAction, setReminderAction } from "@/app/actions/notifications";
import { detectPushSupport, subscribeToPush } from "@/lib/push-client";
import { REMINDER_LEAD_OPTIONS, type ReminderLead } from "@/lib/domain";
import { cn } from "@/lib/cn";

function leadLabel(minutes: number): string {
  return minutes >= 60 ? `${minutes / 60}h antes` : `${minutes} min antes`;
}

export function ReminderToggle({ eventId, initialLead }: { eventId: string; initialLead: number | null }) {
  const [lead, setLead] = useState<number | null>(initialLead);
  const [pending, startTransition] = useTransition();

  function choose(next: ReminderLead | null) {
    startTransition(async () => {
      if (next !== null) {
        const support = detectPushSupport();
        if (support === "ios-needs-install") {
          toast.info("No iPhone, adicione o Bora Rachar à Tela de Início para receber lembretes.");
          return;
        }
        if (support !== "supported") {
          toast.error(support === "denied" ? "Notificações bloqueadas no navegador." : "Seu navegador não suporta notificações.");
          return;
        }
        try {
          const subscription = await subscribeToPush();
          const saved = await savePushSubscriptionAction(subscription);
          if (!saved.ok) throw new Error(saved.error);
        } catch (error) {
          const denied = error instanceof Error && error.message === "permission_denied";
          toast.error(denied ? "Permita as notificações para receber o lembrete." : "Não foi possível ativar as notificações.");
          return;
        }
      }

      const result = await setReminderAction(eventId, next);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setLead(next);
      toast.success(next === null ? "Lembrete desativado." : `Vamos te avisar ${leadLabel(next)} com a rota pronta.`);
    });
  }

  return (
    <div className="rounded-3xl border border-line bg-surface p-4" data-tour="reminder">
      <div className="flex items-center gap-3">
        <span className={cn("grid size-10 place-items-center rounded-2xl", lead ? "bg-brand text-white" : "bg-brand-soft text-brand")}>
          {lead ? <Bell className="size-5" /> : <BellOff className="size-5" />}
        </span>
        <div className="flex-1">
          <p className="font-bold">Lembrete do racha</p>
          <p className="text-xs text-muted">
            {lead ? `Ativo · ${leadLabel(lead)} com link do Waze/Maps` : "Receba um push antes do jogo com a rota"}
          </p>
        </div>
        {lead ? (
          <button
            type="button"
            onClick={() => choose(null)}
            disabled={pending}
            className="text-sm font-semibold text-muted disabled:opacity-50"
          >
            Desativar
          </button>
        ) : null}
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Antecedência do lembrete">
        {REMINDER_LEAD_OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={lead === option}
            disabled={pending}
            onClick={() => choose(option)}
            className={cn(
              "h-10 rounded-full text-xs font-bold transition-colors disabled:opacity-50",
              lead === option ? "bg-brand text-white" : "bg-surface-2 text-fg",
            )}
          >
            {option >= 60 ? `${option / 60}h` : `${option}min`}
          </button>
        ))}
      </div>
    </div>
  );
}
