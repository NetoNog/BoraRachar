import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUserId } from "@/services/auth.service";
import { getEventDetail } from "@/services/events.service";
import { uuidSchema } from "@/lib/validation";
import { hasEnded } from "@/lib/format";
import { EventForm } from "@/components/forms/event-form";

export const metadata = { title: "Editar racha" };

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const valid = uuidSchema.safeParse(id);
  if (!valid.success) notFound();

  const userId = await requireUserId();
  const event = await getEventDetail(userId, valid.data);
  // Only the organizer edits, and only games that are still on.
  if (!event || event.creator_id !== userId) notFound();
  if (event.cancelled_at || hasEnded(event.ends_at)) redirect(`/events/${event.id}`);

  return (
    <main className="px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-16">
      <header className="mb-6 flex items-center gap-3">
        <Link href={`/events/${event.id}`} aria-label="Voltar" className="grid size-11 place-items-center rounded-full bg-surface-2">
          <ArrowLeft className="size-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold">Editar racha</h1>
          <p className="truncate text-xs text-muted">{event.title}</p>
        </div>
      </header>
      <EventForm userId={userId} defaultCity={event.city} defaultState={event.state} initial={event} />
    </main>
  );
}
