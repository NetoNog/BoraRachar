import Link from "next/link";
import { CalendarCheck, Plus } from "lucide-react";
import { requireUserId } from "@/services/auth.service";
import { listMyEvents } from "@/services/events.service";
import { EventRankRow } from "@/components/events/event-card";

export const metadata = { title: "Meus rachas" };

export default async function MyGamesPage() {
  const { going, waitlisted, organizing } = await listMyEvents(await requireUserId());
  const empty = going.length === 0 && waitlisted.length === 0 && organizing.length === 0;

  return (
    <main className="px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-28">
      <h1 className="text-2xl font-extrabold">Meus rachas</h1>
      <p className="mt-1 text-sm text-muted">Jogos confirmados e os que você organiza.</p>

      {empty ? (
        <div className="mt-10 rounded-4xl border border-dashed border-line bg-surface p-8 text-center">
          <CalendarCheck className="mx-auto size-10 text-brand" />
          <h2 className="mt-3 font-bold">Nenhum jogo marcado</h2>
          <p className="mt-1 text-sm text-muted">Confirme presença em um racha ou crie o seu.</p>
          <div className="mt-5 flex justify-center gap-3">
            <Link href="/" className="inline-flex h-11 items-center rounded-full bg-surface-2 px-5 text-sm font-semibold">
              Explorar
            </Link>
            <Link href="/events/new" className="inline-flex h-11 items-center gap-1.5 rounded-full bg-brand px-5 text-sm font-semibold text-white">
              <Plus className="size-4" /> Criar
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-8">
          {going.length > 0 ? (
            <section>
              <h2 className="mb-3 font-bold">Vou colar ({going.length})</h2>
              <ol className="space-y-3">
                {going.map((event, i) => (
                  <li key={event.id}>
                    <EventRankRow event={event} rank={i + 1} />
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
          {waitlisted.length > 0 ? (
            <section>
              <h2 className="mb-1 font-bold">Lista de espera ({waitlisted.length})</h2>
              <p className="mb-3 text-xs text-muted">Se abrir vaga você entra sozinho e recebe um aviso.</p>
              <ol className="space-y-3">
                {waitlisted.map((event, i) => (
                  <li key={event.id}>
                    <EventRankRow event={event} rank={i + 1} />
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
          {organizing.length > 0 ? (
            <section>
              <h2 className="mb-3 font-bold">Organizando ({organizing.length})</h2>
              <ol className="space-y-3">
                {organizing.map((event, i) => (
                  <li key={event.id}>
                    <EventRankRow event={event} rank={i + 1} />
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>
      )}
    </main>
  );
}
