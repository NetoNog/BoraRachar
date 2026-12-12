import "server-only";
import {
  normalizeText,
  photonResponseSchema,
  rankSuggestions,
  toPlaceSuggestion,
  type PlaceSuggestion,
} from "@/lib/places";
import type { Coordinates } from "@/lib/maps";
import { DomainError } from "@/services/errors";

const PHOTON_URL = "https://photon.komoot.io";
const TIMEOUT_MS = 4_000;
// Generic client name: no user or project details are sent to the public server.
const HEADERS = { "User-Agent": "BoraRachar-PWA/1.0", Accept: "application/json" };

const cityCenterCache = new Map<string, Coordinates | null>();

async function photon(path: string, params: Record<string, string | number>): Promise<PlaceSuggestion[]> {
  const url = new URL(path, PHOTON_URL);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));

  let response: Response;
  try {
    response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS), next: { revalidate: 86_400 } });
  } catch (error) {
    console.error("[places] photon request failed", error);
    throw new DomainError("places_unavailable", "Busca de endereços indisponível. Preencha manualmente.");
  }
  if (!response.ok) {
    console.error("[places] photon status", response.status);
    throw new DomainError("places_unavailable", "Busca de endereços indisponível. Preencha manualmente.");
  }
  const body = photonResponseSchema.safeParse(await response.json());
  if (!body.success) return [];
  return body.data.features.map(toPlaceSuggestion).filter((s): s is PlaceSuggestion => s !== null);
}

/** Center of the city, used to bias search results toward it (cached per server instance). */
export async function cityCenter(city: string, state: string): Promise<Coordinates | null> {
  const key = `${normalizeText(city)}|${state}`;
  if (cityCenterCache.has(key)) return cityCenterCache.get(key) ?? null;
  const results = await photon("/api/", { q: `${city}, ${state}, Brasil`, lang: "default", limit: 5, osm_tag: "place" });
  // A city feature carries its own name in `name` (no `city` property).
  const match = results.find((r) => r.state === state && normalizeText(r.city ?? r.name) === normalizeText(city));
  const center = match ? { latitude: match.latitude, longitude: match.longitude } : null;
  cityCenterCache.set(key, center);
  return center;
}

export async function searchPlaces(input: { q: string; city?: string; state?: string }): Promise<PlaceSuggestion[]> {
  const bias = input.city && input.state ? await cityCenter(input.city, input.state).catch(() => null) : null;
  const results = await photon("/api/", {
    q: input.q,
    lang: "default",
    limit: 15,
    ...(bias ? { lat: bias.latitude, lon: bias.longitude, zoom: 12, location_bias_scale: 0.1 } : {}),
  });
  return rankSuggestions(results, { city: input.city, state: input.state }).slice(0, 6);
}

/** Street/place at the given point (used after "usar minha localização"). */
export async function reversePlace(point: Coordinates): Promise<PlaceSuggestion | null> {
  const results = await photon("/reverse", { lat: point.latitude, lon: point.longitude, lang: "default", limit: 1 });
  const first = results[0];
  // Keep the exact GPS point, only the names come from the map.
  return first ? { ...first, latitude: point.latitude, longitude: point.longitude } : null;
}
