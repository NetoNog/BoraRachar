export type RankableEvent = { hype_count: number; starts_at: string; ends_at: string };

const HOUR_MS = 60 * 60 * 1000;

/**
 * "Hot" score: hype matters, but it cools down the further away the game is.
 * Live games and games about to start get the full weight, so a racha with a
 * lot of hype next week does not freeze the top of today's feed.
 *   score = (hype + 1) / (hoursUntilStart + 2) ^ 0.8
 */
export function hotScore(event: RankableEvent, now: Date = new Date()): number {
  const hoursUntil = Math.max(0, (new Date(event.starts_at).getTime() - now.getTime()) / HOUR_MS);
  return (event.hype_count + 1) / Math.pow(hoursUntil + 2, 0.8);
}

export function rankByHotness<T extends RankableEvent>(events: T[], now: Date = new Date()): T[] {
  return [...events].sort((a, b) => hotScore(b, now) - hotScore(a, now) || a.starts_at.localeCompare(b.starts_at));
}

export type LatLng = { latitude: number; longitude: number };

/** Great-circle distance in kilometers (haversine). */
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return `${km.toFixed(km < 10 ? 1 : 0).replace(".", ",")} km`;
}

/** Parses "lat,lng" from a URL param, rejecting anything out of range. */
export function parseLatLng(value: string | undefined): LatLng | null {
  if (!value) return null;
  const [lat, lng] = value.split(",").map(Number);
  if (lat === undefined || lng === undefined || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { latitude: lat, longitude: lng };
}
