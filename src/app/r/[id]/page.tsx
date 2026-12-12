import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Ban, CalendarDays, Flame, MapPin, Users } from "lucide-react";
import { getPublicEvent } from "@/services/public-event.service";
import { getCurrentUserId } from "@/services/auth.service";
import { uuidSchema } from "@/lib/validation";
import { FORMAT_LABELS } from "@/lib/domain";
import { compactNumber, formatEventDate, hasEnded } from "@/lib/format";
import { EventCover } from "@/components/events/event-cover";

type Props = { params: Promise<{ id: string }> };

async function load(id: string) {
  const valid = uuidSchema.safeParse(id);
  return valid.success ? getPublicEvent(valid.data) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await load((await params).id);
  if (!event) return { title: "Racha não encontrado" };
  const description = `${formatEventDate(event.starts_at)} · ${event.location_name}, ${event.city}. ${event.checkin_count} confirmados — bora colar?`;
  return {
    title: event.title,
    description,
    openGraph: { title: `🏀 ${event.title}`, description, type: "website", locale: "pt_BR", siteName: "Bora Rachar" },
    twitter: { card: "summary_large_image", title: `🏀 ${event.title}`, description },
    // Private games keep the WhatsApp preview for link holders but stay out of search engines.
    ...(event.visibility === "private" ? { robots: { index: false, follow: false } } : {}),
  };
}

/** Login-free preview for links shared on WhatsApp/Instagram. Players are sent into the app. */
export default async function PublicEventPage({ params }: Props) {
  const { id } = await params;
  const event = await load(id);
  if (!event) notFound();
  if (await getCurrentUserId()) redirect(`/events/${event.id}`);

  const cancelled = event.cancelled_at !== null;
  const ended = hasEnded(event.ends_at);
  const spots =
    event.max_players === null ? null : Math.max(event.max_players - event.checkin_count, 0);

  return (
    <main className="mx-auto min-h-dvh max-w-md pb-12">
      <EventCover eventId={event.id} bannerUrl={event.banner_url} className="h-64" priority />
      <article className="relative -mt-8 space-y-5 rounded-t-4xl bg-bg px-5 pt-6">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">{FORMAT_LABELS[event.game_format]}</span>
          <span className="flex items-center gap-1 text-sm font-bold">
            <Flame className="size-4 text-brand" fill="currentColor" /> {compactNumber(event.hype_count)}
          </span>
        </div>
        <h1 className="text-2xl leading-tight font-extrabold">{event.title}</h1>

        <ul className="space-y-2 text-sm text-muted">
          <li className="flex items-center gap-2">
            <CalendarDays className="size-4 text-brand" /> {formatEventDate(event.starts_at)}
          </li>
          <li className="flex items-center gap-2">
            <MapPin className="size-4 text-brand" /> {event.location_name} — {event.address}, {event.city}/{event.state}
          </li>
          <li className="flex items-center gap-2">
            <Users className="size-4 text-brand" /> {event.checkin_count} confirmados
            {spots !== null ? ` · ${spots === 0 ? "lotado (tem lista de espera)" : `${spots} vagas`}` : ""}
          </li>
        </ul>

        {event.creator_username ? <p className="text-sm text-muted">Organizado por <strong className="text-fg">{event.creator_username}</strong></p> : null}

        {cancelled || ended ? (
          <p className="flex items-center gap-2 rounded-3xl bg-red-500/10 p-4 text-sm font-medium text-red-500">
            <Ban className="size-4" /> {cancelled ? "Esse racha foi cancelado." : "Esse racha já terminou."}
          </p>
        ) : (
          <Link
            href={`/login?next=${encodeURIComponent(`/events/${event.id}`)}`}
            className="flex h-14 w-full items-center justify-center rounded-full bg-brand text-base font-semibold text-white shadow-[0_10px_24px_-10px_var(--brand)]"
          >
            Entrar e confirmar presença
          </Link>
        )}
        <p className="text-center text-xs text-muted">Bora Rachar · Chamou, fechou, jogou. 🏀</p>
      </article>
    </main>
  );
}
