import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock, MapPin, ScrollText, Users } from "lucide-react";
import { requireUserId } from "@/services/auth.service";
import { getEventDetail } from "@/services/events.service";
import { uuidSchema } from "@/lib/validation";
import { FORMAT_LABELS } from "@/lib/domain";
import { formatDuration, formatEventDate, hasEnded, isLive } from "@/lib/format";
import { googleMapsUrl } from "@/lib/maps";
import { Avatar } from "@/components/ui/avatar";
import { EventCover } from "@/components/events/event-cover";
import { ReportMediaButton } from "@/components/moderation/report-media-button";
import { EventLiveProvider } from "@/components/events/event-live-provider";
import { HypeButton } from "@/components/events/hype-button";
import { Attendees } from "@/components/events/attendees-sheet";
import { CheckinBar } from "@/components/events/checkin-bar";
import { DirectionsButton } from "@/components/events/directions-sheet";
import { ReminderToggle } from "@/components/events/reminder-toggle";
import { ShareButton } from "@/components/events/share-button";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const valid = uuidSchema.safeParse(id);
  if (!valid.success) return { title: "Racha" };
  const userId = await requireUserId();
  const event = await getEventDetail(userId, valid.data);
  return { title: event?.title ?? "Racha" };
}

export default async function EventPage({ params }: Props) {
  const { id } = await params;
  const valid = uuidSchema.safeParse(id);
  if (!valid.success) notFound();

  const userId = await requireUserId();
  const event = await getEventDetail(userId, valid.data);
  if (!event) notFound();

  const closed = hasEnded(event.ends_at);
  const live = isLive(event.starts_at, event.ends_at);
  const destination = { address: event.address, latitude: event.latitude, longitude: event.longitude };
  const isCreator = event.creator_id === userId;

  return (
    <EventLiveProvider eventId={event.id} initialHypeCount={event.hype_count} initialCheckinCount={event.checkin_count}>
      <main className="pb-36">
        <div className="relative">
          <EventCover eventId={event.id} bannerUrl={event.banner_url} className="h-72" priority />
          <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+12px)]">
            <Link href="/" aria-label="Voltar" className="grid size-11 place-items-center rounded-full bg-black/35 text-white backdrop-blur">
              <ArrowLeft className="size-5" />
            </Link>
            <div className="flex gap-2">
              {event.banner_url && !isCreator ? (
                <ReportMediaButton targetType="event_banner" targetId={event.id} mediaUrl={event.banner_url} variant="overlay" />
              ) : null}
              <ShareButton title={event.title} />
            </div>
          </div>
          {live ? (
            <span className="absolute bottom-12 left-5 inline-flex items-center gap-1.5 rounded-full bg-red-500 px-3 py-1 text-xs font-bold text-white">
              <span className="size-1.5 animate-pulse rounded-full bg-white" /> AO VIVO AGORA
            </span>
          ) : null}
        </div>

        <article className="relative -mt-8 space-y-6 rounded-t-4xl bg-bg px-5 pt-3">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-surface-3" aria-hidden />

          <header>
            <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">
              {FORMAT_LABELS[event.game_format]}
            </span>
            <h1 className="mt-3 text-2xl leading-tight font-extrabold">{event.title}</h1>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted">
              <span className="flex items-center gap-1.5">
                <MapPin className="size-4 text-brand" /> {event.city}, {event.state}
              </span>
              <span className="flex items-center gap-1.5">
                <CalendarDays className="size-4 text-brand" /> {formatEventDate(event.starts_at)}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="size-4 text-brand" /> {formatDuration(event.duration_minutes)}
              </span>
            </div>
          </header>

          <Attendees players={event.attendees} maxPlayers={event.max_players} creatorId={event.creator_id} viewerId={userId} />

          <HypeButton eventId={event.id} initialHyped={event.viewerHyped} closed={closed} />

          {event.viewerCheckedIn && !closed ? (
            <ReminderToggle eventId={event.id} initialLead={event.viewerReminderLead} />
          ) : null}

          <section>
            <h2 className="mb-2 flex items-center gap-2 font-bold">
              <ScrollText className="size-4 text-brand" /> Regras do jogo
            </h2>
            <p className="text-sm leading-relaxed whitespace-pre-line text-muted">
              {event.rules || "O organizador não definiu regras. Combinem na quadra!"}
            </p>
          </section>

          <section>
            <h2 className="mb-3 flex items-center gap-2 font-bold">
              <Users className="size-4 text-brand" /> Organizador
            </h2>
            <div className="flex items-center gap-3">
              <Avatar src={event.creator?.avatar_url} name={event.creator?.username} className="size-12" />
              <div className="flex-1">
                <p className="font-bold">{event.creator?.username ?? "Jogador"}</p>
                <p className="text-xs text-muted">Puxou esse racha</p>
              </div>
              {event.creator?.avatar_url && !isCreator ? (
                <ReportMediaButton targetType="avatar" targetId={event.creator_id} mediaUrl={event.creator.avatar_url} variant="icon" />
              ) : null}
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-bold">
                <MapPin className="size-4 text-brand" /> Endereço
              </h2>
              <a href={googleMapsUrl(destination)} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-brand">
                Ver no mapa
              </a>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-3xl border border-line bg-surface p-4">
              <div className="min-w-0">
                <p className="truncate font-bold">{event.location_name}</p>
                <p className="mt-0.5 text-sm text-muted">{event.address}</p>
              </div>
              <DirectionsButton destination={destination} label={`${event.location_name} — ${event.address}`} />
            </div>
          </section>
        </article>

        <CheckinBar
          eventId={event.id}
          initialCheckedIn={event.viewerCheckedIn}
          maxPlayers={event.max_players}
          isCreator={isCreator}
          closed={closed}
        />
      </main>
    </EventLiveProvider>
  );
}
