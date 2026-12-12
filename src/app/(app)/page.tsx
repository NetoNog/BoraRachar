import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell, Flame, Plus, Search, SlidersHorizontal, Trophy } from "lucide-react";
import { getCurrentProfile } from "@/services/auth.service";
import { listCityFeed } from "@/services/events.service";
import type { GameFormat } from "@/lib/database.types";
import { BRAZIL_STATES, FORMAT_LABELS, FORMATS } from "@/lib/domain";
import { EventCard, EventRankRow } from "@/components/events/event-card";
import { CityFilter } from "@/components/location/city-filter";
import { SectionHeader } from "@/components/ui/section-header";
import { cn } from "@/lib/cn";
import { parseLatLng } from "@/lib/ranking";
import { NearMeToggle } from "@/components/location/near-me-toggle";
import { Logo } from "@/components/brand/logo";

type SearchParams = { city?: string; state?: string; format?: string; q?: string; near?: string };

function isFormat(value: string | undefined): value is GameFormat {
  return value !== undefined && (FORMATS as string[]).includes(value);
}

function isState(value: string | undefined): value is (typeof BRAZIL_STATES)[number] {
  return value !== undefined && (BRAZIL_STATES as readonly string[]).includes(value);
}

function buildHref(params: SearchParams, patch: Partial<SearchParams>): string {
  const merged = { ...params, ...patch };
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(merged)) if (value) query.set(key, value);
  const qs = query.toString();
  return qs ? `/?${qs}` : "/";
}

export default async function FeedPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile?.city || !profile.state) redirect("/onboarding");

  // Browsing another city is opt-in via the URL; the profile city is the default.
  const browsingOther = isState(params.state) && Boolean(params.city?.trim());
  const city = browsingOther ? params.city!.trim().slice(0, 80) : profile.city;
  const state = browsingOther ? params.state! : profile.state;
  const format = isFormat(params.format) ? params.format : undefined;
  const search = params.q?.trim().slice(0, 60) || undefined;

  const near = parseLatLng(params.near);
  const events = await listCityFeed(profile.id, { city, state, format, search, near });
  const upcoming = [...events].sort((a, b) => a.starts_at.localeCompare(b.starts_at)).slice(0, 8);
  const currentParams: SearchParams = {
    city: browsingOther ? city : undefined,
    state: browsingOther ? state : undefined,
    format,
    q: search,
    near: near ? params.near : undefined,
  };

  return (
    <main className="pt-[calc(env(safe-area-inset-top)+16px)] pb-28">
      <header className="flex items-center justify-between px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link href="/" aria-label="Bora Rachar — início" className="shrink-0">
            <Logo variant="wordmark" height={42} decorative priority />
          </Link>
          <CityFilter city={city} state={state} homeCity={profile.city} homeState={profile.state} />
        </div>
        <div className="flex gap-2">
        <Link
          href="/ranking"
          aria-label="Ranking da cidade"
          className="grid size-11 place-items-center rounded-full border border-line bg-surface shadow-card"
        >
          <Trophy className="size-5 text-yellow-500" />
        </Link>
        <Link
          href="/my-games"
          aria-label="Meus rachas e lembretes"
          className="relative grid size-11 place-items-center rounded-full border border-line bg-surface shadow-card"
        >
          <Bell className="size-5" />
          <span className="absolute top-2.5 right-3 size-2 rounded-full bg-brand ring-2 ring-surface" />
        </Link>
        </div>
      </header>

      <form action="/" className="mt-5 flex gap-3 px-5" role="search">
        {browsingOther ? (
          <>
            <input type="hidden" name="city" value={city} />
            <input type="hidden" name="state" value={state} />
          </>
        ) : null}
        {format ? <input type="hidden" name="format" value={format} /> : null}
        {near ? <input type="hidden" name="near" value={params.near} /> : null}
        <label className="flex h-12 flex-1 items-center gap-2 rounded-2xl border border-line bg-surface px-4 shadow-card">
          <Search className="size-5 text-brand" />
          <span className="sr-only">Buscar rachas</span>
          <input
            name="q"
            defaultValue={search}
            placeholder="Buscar racha ou quadra"
            className="w-full bg-transparent outline-none placeholder:text-muted"
            enterKeyHint="search"
          />
        </label>
        <button
          type="submit"
          aria-label="Buscar"
          className="grid size-12 place-items-center rounded-2xl bg-brand text-white shadow-[0_10px_24px_-10px_var(--brand)] active:scale-95"
        >
          <SlidersHorizontal className="size-5" />
        </button>
      </form>

      <section className="mt-6" aria-label="Formatos de jogo">
        <SectionHeader title="Formatos" />
        <div className="scrollbar-none flex gap-4 overflow-x-auto px-5">
          {[undefined, ...FORMATS].map((f) => {
            const active = f === format;
            return (
              <Link
                key={f ?? "all"}
                href={buildHref(currentParams, { format: f })}
                aria-current={active ? "true" : undefined}
                className="flex shrink-0 flex-col items-center gap-2"
              >
                <span
                  className={cn(
                    "grid size-16 place-items-center rounded-full text-sm font-extrabold transition-colors",
                    active ? "bg-brand text-white shadow-[0_10px_24px_-10px_var(--brand)]" : "bg-brand-soft text-brand",
                  )}
                >
                  {f ? FORMAT_LABELS[f] : "🏀"}
                </span>
                <span className={cn("text-xs font-semibold", active ? "text-fg" : "text-muted")}>
                  {f ? (f === "21" ? "Vinte e um" : f === "other" ? "Livre" : FORMAT_LABELS[f]) : "Todos"}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {events.length === 0 ? (
        <section className="mx-5 mt-8 rounded-4xl border border-dashed border-line bg-surface p-8 text-center">
          <div className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-brand-soft text-3xl">🏀</div>
          <h2 className="text-lg font-bold">{search || format ? "Nenhum racha encontrado" : `Nenhum racha em ${city} ainda`}</h2>
          <p className="mt-1 text-sm text-muted">
            {search || format ? "Tente outro filtro ou busca." : "Que tal puxar o primeiro jogo e chamar a galera?"}
          </p>
          <Link
            href="/events/new"
            className="mt-5 inline-flex h-12 items-center gap-2 rounded-full bg-brand px-6 font-semibold text-white"
          >
            <Plus className="size-5" /> Criar racha
          </Link>
        </section>
      ) : (
        <>
          <section className="mt-7" aria-label="Próximos rachas">
            <SectionHeader title="Próximos rachas" />
            <div className="scrollbar-none flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2">
              {upcoming.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          </section>

          <section className="mt-6" aria-label={near ? "Mais perto de você" : "Em alta"}>
            <div className="mb-3 flex items-center justify-between gap-3 px-5">
              <h2 className="flex items-center gap-1.5 text-[17px] font-bold">
                {near ? "Mais perto de você" : "Em alta"}
                {!near ? <Flame className="size-5 text-brand" fill="currentColor" /> : null}
              </h2>
              <NearMeToggle active={Boolean(near)} />
            </div>
            {!near ? (
              <p className="-mt-1 mb-3 px-5 text-xs text-muted">Hype da galera + quão perto está do jogo começar.</p>
            ) : null}
            <ol className="space-y-3 px-5">
              {events.map((event, index) => (
                <li key={event.id}>
                  <EventRankRow event={event} rank={index + 1} />
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </main>
  );
}
