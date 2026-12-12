import "server-only";
import { FORECAST_DAYS, openMeteoSchema, summarizeForecast, toUtcHour, type GameForecast } from "@/lib/weather";
import type { Coordinates } from "@/lib/maps";
import { cityCenter } from "@/services/places.service";

const TIMEOUT_MS = 4_000;
const DAY_MS = 24 * 60 * 60 * 1000;

type ForecastTarget = {
  latitude: number | null;
  longitude: number | null;
  city: string;
  state: string;
  starts_at: string;
  ends_at: string;
};

/**
 * Weather during the game (Open-Meteo, free, no key). Null when the game is
 * over, too far ahead, or the service is unavailable: weather is a nice-to-have.
 */
export async function getGameForecast(target: ForecastTarget, now: Date = new Date()): Promise<GameForecast | null> {
  const startsAt = new Date(target.starts_at);
  const endsAt = new Date(target.ends_at);
  if (endsAt <= now || startsAt.getTime() - now.getTime() > (FORECAST_DAYS - 1) * DAY_MS) return null;

  try {
    const point: Coordinates | null =
      target.latitude !== null && target.longitude !== null
        ? { latitude: target.latitude, longitude: target.longitude }
        : await cityCenter(target.city, target.state);
    if (!point) return null;

    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", point.latitude.toFixed(3));
    url.searchParams.set("longitude", point.longitude.toFixed(3));
    url.searchParams.set("hourly", "temperature_2m,precipitation_probability,weather_code");
    url.searchParams.set("timezone", "GMT");
    url.searchParams.set("start_hour", toUtcHour(startsAt));
    url.searchParams.set("end_hour", toUtcHour(endsAt));

    const response = await fetch(url, {
      headers: { "User-Agent": "BoraRachar-PWA/1.0" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: 1800 },
    });
    if (!response.ok) {
      console.error("[weather] open-meteo status", response.status);
      return null;
    }
    const parsed = openMeteoSchema.safeParse(await response.json());
    return parsed.success ? summarizeForecast(parsed.data, startsAt, endsAt) : null;
  } catch (error) {
    console.error("[weather] forecast failed", error);
    return null;
  }
}
