"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { Sheet } from "@/components/ui/sheet";
import type { PlayerPreview } from "@/services/events.service";
import { useEventLive } from "@/components/events/event-live-provider";
import { ReportMediaButton } from "@/components/moderation/report-media-button";
import { POSITION_LABELS, SKILL_LABELS } from "@/lib/domain";
import { summarizePositions } from "@/lib/lineup";
import { levelFromXp } from "@/lib/levels";

export function Attendees({
  players,
  maxPlayers,
  creatorId,
  viewerId,
}: {
  players: PlayerPreview[];
  maxPlayers: number | null;
  creatorId: string;
  viewerId: string;
}) {
  const [open, setOpen] = useState(false);
  const { checkinCount } = useEventLive();
  const lineup = summarizePositions(players.map((p) => p.position));

  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <AvatarStack players={players} total={checkinCount} max={4} size="size-9" />
        <span className="text-sm font-semibold">
          {checkinCount === 0 ? "Ninguém confirmado ainda" : `${checkinCount}${maxPlayers ? `/${maxPlayers}` : ""} vão colar`}
        </span>
      </div>
      {checkinCount > 0 ? (
        <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-brand">
          Ver todos
        </button>
      ) : null}

      <Sheet open={open} onClose={() => setOpen(false)} title={`Confirmados (${checkinCount})`}>
        {lineup ? <p className="mb-3 rounded-2xl bg-brand-soft px-3 py-2 text-xs font-semibold text-brand">{lineup}</p> : null}
        <ul className="space-y-2">
          {players.map((p, i) => (
            <li key={p.user_id} className="flex items-center gap-3 rounded-2xl bg-surface-2 p-2.5">
              <span className="w-5 text-center text-xs font-bold text-muted">{i + 1}</span>
              <Link
                href={p.user_id === viewerId ? "/profile" : `/players/${p.user_id}`}
                onClick={() => setOpen(false)}
                className="flex min-w-0 flex-1 items-center gap-3"
              >
                <Avatar src={p.avatar_url} name={p.username} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate font-semibold">{p.username ?? "Jogador"}</span>
                    <span className="shrink-0 rounded-full bg-brand px-1.5 text-[10px] font-extrabold text-white">
                      Nv {levelFromXp(p.xp)}
                    </span>
                  </span>
                  {p.position || p.skill_level ? (
                    <span className="block truncate text-xs text-muted">
                      {[p.position ? POSITION_LABELS[p.position] : null, p.skill_level ? SKILL_LABELS[p.skill_level] : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  ) : null}
                </span>
              </Link>
              {p.status === "arrived" ? (
                <span className="rounded-full bg-green-500/15 px-2 py-0.5 text-[10px] font-bold text-green-500">Na quadra</span>
              ) : null}
              {p.user_id === creatorId ? (
                <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold text-brand">Organizador</span>
              ) : null}
              {p.avatar_url && p.user_id !== viewerId ? (
                <ReportMediaButton targetType="avatar" targetId={p.user_id} mediaUrl={p.avatar_url} variant="icon" />
              ) : null}
            </li>
          ))}
        </ul>
      </Sheet>
    </div>
  );
}
