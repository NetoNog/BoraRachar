import Link from "next/link";
import { redirect } from "next/navigation";
import { MapPinOff } from "lucide-react";
import { getCurrentProfile } from "@/services/auth.service";
import { listCityFeed } from "@/services/events.service";
import { cityCenter } from "@/services/places.service";
import { BRAZIL_STATES } from "@/lib/domain";
import { formatEventDate, isLive } from "@/lib/format";
import { CityFilter } from "@/components/location/city-filter";
import { RachaMap, type MapRacha } from "@/components/location/racha-map";

export const metadata = { title: "Mapa" };

type SearchParams = { city?: string; state?: string };

function isState(value: string | undefined): value is (typeof BRAZIL_STATES)[number] {
  return value !== undefined && (BRAZIL_STATES as readonly string[]).includes(value);
}

export default async function MapPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile?.city || !profile.state) redirect("/onboarding");

  const browsingOther = isState(params.state) && Boolean(params.city?.trim());
  const city = browsingOther ? params.city!.trim().slice(0, 80) : profile.city;
  const state = browsingOther ? params.state! : profile.state;

  const [events, center] = await Promise.all([
    listCityFeed(profile.id, { city, state }),
    cityCenter(city, state).catch(() => null),
  ]);

  const now = new Date();
  const pinned: MapRacha[] = events.flatMap((e) =>
    e.latitude !== null && e.longitude !== null
      ? [
          {
            id: e.id,
            title: e.title,
            locationName: e.location_name,
            when: formatEventDate(e.starts_at, now),
            hype: e.hype_count,
            live: isLive(e.starts_at, e.ends_at, now),
            latitude: e.latitude,
            longitude: e.longitude,
          },
        ]
      : [],
  );
  const unpinned = events.filter((e) => e.latitude === null || e.longitude === null);

  return (
    <main className="flex h-dvh flex-col pb-[calc(4rem+env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-3">
        <CityFilter city={city} state={state} homeCity={profile.city} homeState={profile.state} basePath="/map" />
        <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">
          {pinned.length} no mapa
        </span>
      </header>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <RachaMap rachas={pinned} cityCenter={center} />
      </div>

      {unpinned.length > 0 ? (
        <details className="border-t border-line bg-surface px-5 py-3 text-sm">
          <summary className="flex cursor-pointer items-center gap-2 font-semibold">
            <MapPinOff className="size-4 text-muted" /> {unpinned.length} sem localização exata
          </summary>
          <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto">
            {unpinned.map((e) => (
              <li key={e.id}>
                <Link href={`/events/${e.id}`} className="block truncate py-1 text-brand">
                  {e.title} · {e.location_name}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </main>
  );
}
