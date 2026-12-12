import Link from "next/link";
import { CalendarDays, Flame, MapPin } from "lucide-react";
import type { FeedEvent } from "@/services/events.service";
import { FORMAT_LABELS, SKILL_LABELS } from "@/lib/domain";
import { compactNumber, formatEventDate, isLive } from "@/lib/format";
import { formatDistance } from "@/lib/ranking";
import { AvatarStack } from "@/components/ui/avatar";
import { EventCover } from "@/components/events/event-cover";
import { cn } from "@/lib/cn";

function spotsLabel(event: FeedEvent): string {
  if (event.cancelled_at) return "Cancelado";
  if (event.max_players === null) return `${event.checkin_count} confirmados`;
  const left = Math.max(event.max_players - event.checkin_count, 0);
  return left === 0 ? "Lotado" : `${left} vagas`;
}

/** Large card for the horizontal "upcoming" carousel (mirrors the mockup's Upcoming Events). */
export function EventCard({ event, className }: { event: FeedEvent; className?: string }) {
  const live = isLive(event.starts_at, event.ends_at);
  return (
    <Link
      href={`/events/${event.id}`}
      className={cn(
        "hover-lift block w-[270px] shrink-0 snap-start rounded-4xl border border-line bg-surface p-2.5 shadow-card transition-transform",
        className,
      )}
    >
      <div className="relative">
        <EventCover eventId={event.id} bannerUrl={event.banner_url} className="h-36 rounded-3xl" />
        <span className="absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-orange-600">
          {FORMAT_LABELS[event.game_format]}
          {event.skill_level ? ` · ${SKILL_LABELS[event.skill_level]}` : ""}
          {event.visibility === "private" ? " · 🔒 Privado" : ""}
        </span>
        {event.distanceKm !== null ? (
          <span className="absolute right-3 bottom-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur">
            {formatDistance(event.distanceKm)}
          </span>
        ) : null}
        {live ? (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-red-500 px-2.5 py-1 text-[11px] font-bold text-white">
            <span className="size-1.5 animate-pulse rounded-full bg-white" /> AO VIVO
          </span>
        ) : null}
        <span
          className={cn(
            "absolute top-3 right-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold",
            event.viewerHyped ? "bg-brand text-white" : "bg-black/45 text-white backdrop-blur",
          )}
        >
          <Flame className="size-3.5" fill="currentColor" /> {compactNumber(event.hype_count)}
        </span>
      </div>
      <div className="px-1.5 pt-3 pb-1.5">
        <h3 className="truncate text-[15px] font-bold">{event.title}</h3>
        <div className="mt-1.5 flex items-center gap-3 text-xs text-muted">
          <span className="flex min-w-0 items-center gap-1">
            <MapPin className="size-3.5 shrink-0 text-brand" />
            <span className="truncate">{event.location_name}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1">
            <CalendarDays className="size-3.5 text-brand" />
            {formatEventDate(event.starts_at)}
          </span>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-sm font-bold text-brand">{spotsLabel(event)}</span>
          <AvatarStack players={event.attendees} total={event.checkin_count} max={3} size="size-7" />
        </div>
      </div>
    </Link>
  );
}

/** Compact row for the hype ranking list. */
export function EventRankRow({ event, rank }: { event: FeedEvent; rank: number }) {
  const live = isLive(event.starts_at, event.ends_at);
  return (
    <Link
      href={`/events/${event.id}`}
      className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-2.5 shadow-card transition-transform active:scale-[0.99]"
    >
      <div className="relative">
        <EventCover eventId={event.id} bannerUrl={event.banner_url} className="size-20 rounded-2xl" />
        <span
          className={cn(
            "absolute -top-1.5 -left-1.5 grid size-7 place-items-center rounded-full text-xs font-extrabold ring-2 ring-surface",
            rank === 1 ? "bg-brand text-white" : "bg-surface-2 text-fg",
          )}
        >
          {rank}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold text-brand">
            {FORMAT_LABELS[event.game_format]}
          </span>
          {event.cancelled_at ? (
            <span className="text-[10px] font-bold text-red-500">CANCELADO</span>
          ) : live ? (
            <span className="text-[10px] font-bold text-red-500">● AO VIVO</span>
          ) : null}
          {event.distanceKm !== null ? (
            <span className="text-[10px] font-semibold text-muted">{formatDistance(event.distanceKm)}</span>
          ) : null}
        </div>
        <h3 className="mt-1 truncate text-[15px] font-bold">{event.title}</h3>
        <p className="mt-0.5 truncate text-xs text-muted">
          {event.location_name} · {formatEventDate(event.starts_at)}
        </p>
      </div>
      <div className="flex flex-col items-center gap-0.5 pr-2">
        <Flame className={cn("size-5", event.viewerHyped ? "text-brand" : "text-muted")} fill="currentColor" />
        <span className="text-sm font-extrabold tabular-nums">{compactNumber(event.hype_count)}</span>
      </div>
    </Link>
  );
}
