"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Clock, MapPinCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { markArrivedAction, setCheckinAction } from "@/app/actions/events";
import type { CheckinStatus } from "@/lib/database.types";
import { distanceKm, formatDistance } from "@/lib/ranking";
import { useNowMinute } from "@/hooks/use-now";
import { Button } from "@/components/ui/button";
import { useEventLive } from "@/components/events/event-live-provider";

/** How far from the court a player may be to check in ("Cheguei"). Soft, client-side check. */
const ARRIVAL_RADIUS_KM = 0.5;
const ARRIVAL_OPENS_BEFORE_MS = 30 * 60 * 1000;

function currentPosition(): Promise<GeolocationPosition | null> {
  if (!("geolocation" in navigator)) return Promise.resolve(null);
  return new Promise((resolve) =>
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), {
      enableHighAccuracy: true,
      timeout: 8000,
      maximumAge: 0,
    }),
  );
}

/** Sticky bottom bar (mirrors the mockup's "Total price / Book now" bar). */
export function CheckinBar({
  eventId,
  initialStatus,
  initialWaitlistPosition,
  maxPlayers,
  isCreator,
  started: startedOnServer,
  closedLabel,
  startsAt,
  endsAt,
  court,
}: {
  eventId: string;
  initialStatus: CheckinStatus | null;
  initialWaitlistPosition: number | null;
  maxPlayers: number | null;
  isCreator: boolean;
  /** Kick-off already passed when the page rendered: confirmed players can no longer leave. */
  started: boolean;
  /** Set when the game can no longer be joined ("Racha encerrado" / "Racha cancelado"). */
  closedLabel: string | null;
  startsAt: string;
  endsAt: string;
  court: { latitude: number; longitude: number } | null;
}) {
  const router = useRouter();
  const { checkinCount, setCheckinCount } = useEventLive();
  const [status, setStatus] = useState<CheckinStatus | null>(initialStatus);
  const [position, setPosition] = useState<number | null>(initialWaitlistPosition);
  const [pending, startTransition] = useTransition();
  const now = useNowMinute();

  const full = maxPlayers !== null && checkinCount >= maxPlayers;
  // The database refuses leaving after kick-off; hide "Sair" from then on.
  const started = startedOnServer || (now > 0 && now >= new Date(startsAt).getTime());
  const arrivalOpen =
    now > 0 && now >= new Date(startsAt).getTime() - ARRIVAL_OPENS_BEFORE_MS && now <= new Date(endsAt).getTime();

  function apply(result: { status: CheckinStatus | null; checkinCount: number; waitlistPosition: number | null }) {
    setStatus(result.status);
    setPosition(result.waitlistPosition);
    setCheckinCount(result.checkinCount);
    router.refresh();
  }

  function join() {
    startTransition(async () => {
      const result = await setCheckinAction(eventId, true);
      if (!result.ok) return void toast.error(result.error);
      apply(result.data);
      navigator.vibrate?.(25);
      toast.success(
        result.data.status === "waitlisted"
          ? `Racha lotado: você é o ${result.data.waitlistPosition}º da lista de espera. Avisamos se abrir vaga!`
          : "Presença confirmada! +10 XP 🏀",
      );
    });
  }

  function leave() {
    startTransition(async () => {
      const result = await setCheckinAction(eventId, false);
      if (!result.ok) return void toast.error(result.error);
      apply(result.data);
      toast.success(status === "waitlisted" ? "Você saiu da lista de espera." : "Presença cancelada.");
    });
  }

  function arrive() {
    startTransition(async () => {
      let position: { latitude: number; longitude: number; accuracy: number | null } | null = null;
      if (court) {
        const pos = await currentPosition();
        if (!pos) return void toast.error("Ative a localização para fazer o check-in na quadra.");
        position = { latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy };
        // Quick feedback only: the server makes the real check.
        const km = distanceKm(court, position);
        if (km > ARRIVAL_RADIUS_KM) {
          toast.error(`Você está a ${formatDistance(km)} da quadra. Faça o check-in quando chegar.`);
          return;
        }
      }
      const result = await markArrivedAction(eventId, position);
      if (!result.ok) return void toast.error(result.error);
      apply(result.data);
      navigator.vibrate?.([20, 40, 20]);
      toast.success(
        result.data.verified
          ? "Check-in feito! +50 XP 💪"
          : "Check-in feito! Esse racha não tem localização da quadra, então não vale XP.",
      );
    });
  }

  const spotsText =
    maxPlayers === null ? "Vagas livres" : full ? "Lotado" : `${Math.max(maxPlayers - checkinCount, 0)} de ${maxPlayers}`;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t border-line bg-nav px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] backdrop-blur-xl">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs text-muted">{status === "waitlisted" ? "Lista de espera" : "Vagas"}</p>
          <p className="truncate text-lg font-extrabold text-brand">
            {status === "waitlisted" && position ? `Você é o ${position}º` : spotsText}
          </p>
        </div>

        {closedLabel ? (
          <Button size="lg" variant="secondary" disabled className="flex-1">
            {closedLabel}
          </Button>
        ) : status === "arrived" ? (
          <Button size="lg" variant="secondary" disabled className="flex-1">
            <MapPinCheck className="size-5 text-brand" /> Você está na quadra
          </Button>
        ) : status === "going" && arrivalOpen ? (
          <div className="flex flex-1 items-center gap-2">
            <Button size="lg" className="flex-1" onClick={arrive} loading={pending} data-tour="checkin">
              <MapPinCheck className="size-5" /> Cheguei!
            </Button>
            {!isCreator && !started ? (
              <Button size="lg" variant="ghost" onClick={leave} disabled={pending} className="px-3 text-sm">
                Sair
              </Button>
            ) : null}
          </div>
        ) : status === "going" ? (
          <Button
            size="lg"
            variant="secondary"
            className="flex-1"
            onClick={leave}
            loading={pending}
            disabled={isCreator}
            title={isCreator ? "O organizador está sempre na lista" : undefined}
            data-tour="checkin"
          >
            <Check className="size-5 text-brand" /> {isCreator ? "Você organiza" : "Confirmado · sair"}
          </Button>
        ) : status === "waitlisted" ? (
          <Button size="lg" variant="secondary" className="flex-1" onClick={leave} loading={pending}>
            <Clock className="size-5 text-brand" /> Sair da espera
          </Button>
        ) : (
          <Button size="lg" className="flex-1" onClick={join} loading={pending} data-tour="checkin">
            <UserPlus className="size-5" /> {full ? "Entrar na lista de espera" : "Vou colar!"}
          </Button>
        )}
      </div>
    </div>
  );
}
