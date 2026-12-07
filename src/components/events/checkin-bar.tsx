"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { setCheckinAction } from "@/app/actions/events";
import { Button } from "@/components/ui/button";
import { useEventLive } from "@/components/events/event-live-provider";

/** Sticky bottom bar (mirrors the mockup's "Total price / Book now" bar). */
export function CheckinBar({
  eventId,
  initialCheckedIn,
  maxPlayers,
  isCreator,
  closed,
}: {
  eventId: string;
  initialCheckedIn: boolean;
  maxPlayers: number | null;
  isCreator: boolean;
  closed: boolean;
}) {
  const router = useRouter();
  const { checkinCount, setCheckinCount } = useEventLive();
  const [checkedIn, setCheckedIn] = useState(initialCheckedIn);
  const [pending, startTransition] = useTransition();
  const full = maxPlayers !== null && checkinCount >= maxPlayers && !checkedIn;

  function toggle() {
    const next = !checkedIn;
    setCheckedIn(next);
    setCheckinCount((c) => Math.max(c + (next ? 1 : -1), 0));
    if (next) navigator.vibrate?.(25);

    startTransition(async () => {
      const result = await setCheckinAction(eventId, next);
      if (!result.ok) {
        setCheckedIn(!next);
        setCheckinCount((c) => Math.max(c + (next ? -1 : 1), 0));
        toast.error(result.error);
        return;
      }
      setCheckinCount(result.data.checkinCount);
      toast.success(next ? "Presença confirmada! Bora jogar 🏀" : "Presença cancelada.");
      router.refresh();
    });
  }

  const spotsText =
    maxPlayers === null ? "Vagas livres" : `${Math.max(maxPlayers - checkinCount, 0)} de ${maxPlayers}`;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t border-line bg-nav px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] backdrop-blur-xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs text-muted">Vagas</p>
          <p className="text-lg font-extrabold text-brand">{spotsText}</p>
        </div>
        {closed ? (
          <Button size="lg" variant="secondary" disabled className="flex-1">
            Racha encerrado
          </Button>
        ) : checkedIn ? (
          <Button
            size="lg"
            variant="secondary"
            className="flex-1"
            onClick={toggle}
            loading={pending}
            disabled={isCreator}
            title={isCreator ? "O organizador está sempre na lista" : undefined}
            data-tour="checkin"
          >
            <Check className="size-5 text-brand" /> {isCreator ? "Você organiza" : "Confirmado · sair"}
          </Button>
        ) : (
          <Button size="lg" className="flex-1" onClick={toggle} loading={pending} disabled={full} data-tour="checkin">
            <UserPlus className="size-5" /> {full ? "Lotado" : "Vou colar!"}
          </Button>
        )}
      </div>
    </div>
  );
}
