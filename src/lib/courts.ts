import { distanceKm } from "@/lib/ranking";

/** Max distance for two points to be considered the same court. Mirrors public.court_matches. */
export const COURT_MATCH_METERS = 150;

export type CourtRef = {
  name: string;
  city: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
};

function sameText(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** Same court: same city and, when both have coordinates, within 150 m; otherwise same name. */
export function isSameCourt(favorite: CourtRef, court: CourtRef): boolean {
  if (favorite.city !== court.city || favorite.state !== court.state) return false;
  if (
    favorite.latitude !== null &&
    favorite.longitude !== null &&
    court.latitude !== null &&
    court.longitude !== null
  ) {
    const meters =
      distanceKm(
        { latitude: favorite.latitude, longitude: favorite.longitude },
        { latitude: court.latitude, longitude: court.longitude },
      ) * 1000;
    return meters <= COURT_MATCH_METERS;
  }
  return sameText(favorite.name, court.name);
}
