import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowLeft, Ban, CalendarDays, CircleCheck, CircleX, Clock, Lock, MapPin, Repeat, ScrollText, Users } from "lucide-react";
import { requireUserId } from "@/services/auth.service";
import { getEventDetail } from "@/services/events.service";
import { uuidSchema } from "@/lib/validation";
import { FORMAT_LABELS, SKILL_LABELS } from "@/lib/domain";
import { formatDuration, formatEventDate, hasEnded, hasStarted, isLive, isWallClosed } from "@/lib/format";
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
import { OrganizerActions } from "@/components/events/organizer-actions";
import { FavoriteCourtButton } from "@/components/events/favorite-court-button";
import { isFavoriteCourt } from "@/services/favorites.service";
import { listComments } from "@/services/comments.service";
import { publicEnv } from "@/lib/env";
import { GameWeather } from "@/components/events/game-weather";
import { EventWall } from "@/components/events/event-wall";
import { AddToCalendar } from "@/components/events/add-to-calendar";
import { AttendancePanel } from "@/components/events/attendance-panel";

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

  const cancelled = event.cancelled_at !== null;
  const ended = hasEnded(event.ends_at);
  const closed = cancelled || ended;
  const live = isLive(event.starts_at, event.ends_at);
  const destination = { address: event.address, latitude: event.latitude, longitude: event.longitude };
  const isCreator = event.creator_id === userId;
  const isPrivate = event.visibility === "private";
  const started = hasStarted(event.starts_at);
  const viewerMark = isCreator ? undefined : event.attendance[userId];
  const [favoriteCourt, comments] = await Promise.all([
    isFavoriteCourt(userId, { ...event, name: event.location_name }),
    listComments(event.id),
  ]);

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
              <ShareButton title={event.title} eventId={event.id} />
            </div>
          </div>
          {cancelled ? (
            <span className="absolute bottom-12 left-5 inline-flex items-center gap-1.5 rounded-full bg-red-500 px-3 py-1 text-xs font-bold text-white">
              <Ban className="size-3.5" /> CANCELADO
            </span>
          ) : live ? (
            <span className="absolute bottom-12 left-5 inline-flex items-center gap-1.5 rounded-full bg-red-500 px-3 py-1 text-xs font-bold text-white">
              <span className="size-1.5 animate-pulse rounded-full bg-white" /> AO VIVO AGORA
            </span>
          ) : null}
        </div>

        <article className="relative -mt-8 space-y-6 rounded-t-4xl bg-bg px-5 pt-3">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-surface-3" aria-hidden />

          <header>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">
                {FORMAT_LABELS[event.game_format]}
              </span>
              <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-bold">
                {event.skill_level ? `Nível ${SKILL_LABELS[event.skill_level].toLowerCase()}` : "Aberto a todos os níveis"}
              </span>
              {isPrivate ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1 text-xs font-bold">
                  <Lock className="size-3.5 text-brand" /> Privado
                </span>
              ) : null}
            </div>
            <h1 className={`mt-3 text-2xl leading-tight font-extrabold ${cancelled ? "text-muted line-through" : ""}`}>
              {event.title}
            </h1>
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
              {event.series_id ? (
                <span className="flex items-center gap-1.5">
                  <Repeat className="size-4 text-brand" /> Toda semana
                </span>
              ) : null}
            </div>
          </header>

          {cancelled ? (
            <p role="status" className="rounded-3xl bg-red-500/10 p-4 text-sm font-medium text-red-500">
              Esse racha foi cancelado pelo organizador.
            </p>
          ) : null}

          {isPrivate && !closed ? (
            <p className="-mt-2 flex items-start gap-2 rounded-3xl bg-surface-2 p-4 text-sm text-muted">
              <Lock className="mt-0.5 size-4 shrink-0 text-brand" />
              {isCreator
                ? "Racha privado: não aparece no feed nem no mapa. Compartilhe o link com a turma para chamar a galera."
                : "Racha privado: só quem recebeu o link vê esse jogo."}
            </p>
          ) : null}

          {isCreator && !closed ? <OrganizerActions eventId={event.id} inSeries={event.series_id !== null} /> : null}

          {isCreator && !cancelled && started ? (
            <AttendancePanel
              eventId={event.id}
              players={event.attendees.filter((p) => p.user_id !== userId)}
              initialMarks={event.attendance}
              startsAt={event.starts_at}
              endsAt={event.ends_at}
            />
          ) : null}

          {viewerMark === false ? (
            <p role="status" className="flex items-start gap-2 rounded-3xl bg-red-500/10 p-4 text-sm font-medium text-red-500">
              <CircleX className="mt-0.5 size-4 shrink-0" />
              O organizador marcou que você furou esse racha. Se foi engano, chama ele no mural.
            </p>
          ) : viewerMark === true ? (
            <p role="status" className="flex items-start gap-2 rounded-3xl bg-green-500/10 p-4 text-sm font-medium text-green-600">
              <CircleCheck className="mt-0.5 size-4 shrink-0" />
              O organizador confirmou sua presença nesse racha.
            </p>
          ) : null}

          <Attendees players={event.attendees} maxPlayers={event.max_players} creatorId={event.creator_id} viewerId={userId} />

          <HypeButton eventId={event.id} initialHyped={event.viewerHyped} closed={closed} />

          {event.waitlist.length > 0 && !closed ? (
            <p className="-mt-3 text-xs text-muted">
              ⏳ {event.waitlist.length} na lista de espera — entram automaticamente se abrir vaga.
            </p>
          ) : null}

          {!closed ? (
            <Suspense fallback={null}>
              <GameWeather {...event} />
            </Suspense>
          ) : null}

          {(event.viewerStatus === "going" || event.viewerStatus === "arrived") && !closed ? (
            <ReminderToggle eventId={event.id} initialLead={event.viewerReminderLead} />
          ) : null}

          {!closed ? <AddToCalendar event={event} eventUrl={`${publicEnv.siteUrl()}/events/${event.id}`} /> : null}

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
              <Link href={`/players/${event.creator_id}`} className="flex flex-1 items-center gap-3">
                <Avatar src={event.creator?.avatar_url} name={event.creator?.username} className="size-12" />
                <div className="flex-1">
                  <p className="font-bold">{event.creator?.username ?? "Jogador"}</p>
                  <p className="text-xs text-muted">{isCreator ? "Você puxou esse racha" : "Puxou esse racha · ver perfil"}</p>
                </div>
              </Link>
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
                <div className="mt-2">
                  <FavoriteCourtButton eventId={event.id} initialFavorite={favoriteCourt} />
                </div>
              </div>
              <DirectionsButton destination={destination} label={`${event.location_name} — ${event.address}`} />
            </div>
          </section>
          <EventWall
            eventId={event.id}
            viewerId={userId}
            isOrganizer={isCreator}
            closed={cancelled || isWallClosed(event.ends_at)}
            initialComments={comments}
          />
        </article>

        <CheckinBar
          eventId={event.id}
          initialStatus={event.viewerStatus}
          initialWaitlistPosition={event.viewerWaitlistPosition}
          maxPlayers={event.max_players}
          isCreator={isCreator}
          started={started}
          closedLabel={cancelled ? "Racha cancelado" : ended ? "Racha encerrado" : null}
          startsAt={event.starts_at}
          endsAt={event.ends_at}
          court={event.latitude !== null && event.longitude !== null ? { latitude: event.latitude, longitude: event.longitude } : null}
        />
      </main>
    </EventLiveProvider>
  );
}
