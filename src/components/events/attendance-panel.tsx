"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ClipboardCheck, MapPinCheck } from "lucide-react";
import { toast } from "sonner";
import { markAttendanceAction } from "@/app/actions/events";
import { isAttendanceOpen } from "@/lib/reliability";
import { cn } from "@/lib/cn";
import { useNowMinute } from "@/hooks/use-now";
import { Avatar } from "@/components/ui/avatar";

type Player = { user_id: string; username: string | null; avatar_url: string | null; verified: boolean };

/**
 * Organizer's roll call after kick-off: "Veio" or "Furou" for each confirmed player.
 * GPS-verified arrivals are already present and locked. Tapping the selected option
 * again clears the mark. Editable until 48 h after the end, read-only afterwards.
 */
export function AttendancePanel({
  eventId,
  players,
  initialMarks,
  startsAt,
  endsAt,
}: {
  eventId: string;
  players: Player[];
  initialMarks: Record<string, boolean>;
  startsAt: string;
  endsAt: string;
}) {
  const [marks, setMarks] = useState(initialMarks);
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const now = useNowMinute();
  // Before hydration (now = 0) keep the buttons disabled instead of guessing.
  const open = now > 0 && isAttendanceOpen(startsAt, endsAt, now);

  const unmarked = players.filter((p) => !p.verified && marks[p.user_id] === undefined).length;

  function toggle(playerId: string, present: boolean) {
    const previous = marks[playerId];
    const next = previous === present ? null : present;
    setMarks((m) => {
      const copy = { ...m };
      if (next === null) delete copy[playerId];
      else copy[playerId] = next;
      return copy;
    });
    setBusy(playerId);
    startTransition(async () => {
      const result = await markAttendanceAction(eventId, playerId, next);
      setBusy(null);
      if (!result.ok) {
        setMarks((m) => {
          const copy = { ...m };
          if (previous === undefined) delete copy[playerId];
          else copy[playerId] = previous;
          return copy;
        });
        toast.error(result.error);
      }
    });
  }

  return (
    <section aria-labelledby="attendance-title" className="rounded-3xl border border-line bg-surface p-4">
      <h2 id="attendance-title" className="flex items-center gap-2 font-bold">
        <ClipboardCheck className="size-4 text-brand" /> Presença
      </h2>
      <p className="mt-1 text-xs text-muted">
        {open
          ? unmarked > 0
            ? `Marque quem veio e quem furou. Faltam ${unmarked}. Quem furar perde os 10 XP da confirmação.`
            : "Tudo marcado. Dá para corrigir até 48 h depois do fim do racha."
          : "A lista de presença fechou 48 h depois do fim do racha."}
      </p>

      {players.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Ninguém além de você confirmou presença.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {players.map((p) => {
            const mark = marks[p.user_id];
            const name = p.username ?? "Jogador";
            return (
              <li key={p.user_id} className="flex items-center gap-3 py-2.5">
                <Link href={`/players/${p.user_id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar src={p.avatar_url} name={p.username} className="size-9" />
                  <span className="truncate text-sm font-semibold">{name}</span>
                </Link>
                {p.verified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-green-500/15 px-3 py-1.5 text-xs font-bold text-green-600">
                    <MapPinCheck className="size-3.5" /> Chegou (GPS)
                  </span>
                ) : (
                  <div className="flex gap-1.5" role="group" aria-label={`Presença de ${name}`}>
                    <button
                      type="button"
                      aria-pressed={mark === true}
                      disabled={!open || busy === p.user_id}
                      onClick={() => toggle(p.user_id, true)}
                      className={cn(
                        "h-9 rounded-full px-3 text-xs font-bold transition-colors disabled:opacity-50",
                        mark === true ? "bg-green-500 text-white" : "bg-surface-2 text-fg",
                      )}
                    >
                      Veio
                    </button>
                    <button
                      type="button"
                      aria-pressed={mark === false}
                      disabled={!open || busy === p.user_id}
                      onClick={() => toggle(p.user_id, false)}
                      className={cn(
                        "h-9 rounded-full px-3 text-xs font-bold transition-colors disabled:opacity-50",
                        mark === false ? "bg-red-500 text-white" : "bg-surface-2 text-fg",
                      )}
                    >
                      Furou
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
