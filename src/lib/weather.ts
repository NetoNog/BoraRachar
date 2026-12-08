import { z } from "zod";

/** Open-Meteo forecast horizon. */
export const FORECAST_DAYS = 16;
/** From this chance of rain on, the reminder push warns the players. */
export const RAIN_ALERT_PERCENT = 40;

export const openMeteoSchema = z.object({
  hourly: z.object({
    time: z.array(z.string()),
    temperature_2m: z.array(z.number().nullable()),
    precipitation_probability: z.array(z.number().nullable()),
    weather_code: z.array(z.number().nullable()),
  }),
});
export type OpenMeteoResponse = z.infer<typeof openMeteoSchema>;

export type GameForecast = {
  /** Highest chance of rain during the game, 0–100. */
  rainChance: number;
  minTemp: number;
  maxTemp: number;
  emoji: string;
  label: string;
};

/** WMO weather code → short pt-BR description. */
export function describeWeatherCode(code: number): { emoji: string; label: string } {
  if (code === 0) return { emoji: "☀️", label: "Céu limpo" };
  if (code <= 2) return { emoji: "🌤️", label: "Poucas nuvens" };
  if (code === 3) return { emoji: "☁️", label: "Nublado" };
  if (code === 45 || code === 48) return { emoji: "🌫️", label: "Neblina" };
  if (code >= 51 && code <= 57) return { emoji: "🌦️", label: "Garoa" };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { emoji: "🌧️", label: "Chuva" };
  if (code >= 95) return { emoji: "⛈️", label: "Tempestade" };
  return { emoji: "🌥️", label: "Tempo instável" };
}

/** Open-Meteo "YYYY-MM-DDTHH:00" in UTC for the hour that contains `date`. */
export function toUtcHour(date: Date): string {
  return date.toISOString().slice(0, 13) + ":00";
}

/** Summarizes the hours that overlap the game (the hour of kick-off up to the end). */
export function summarizeForecast(data: OpenMeteoResponse, startsAt: Date, endsAt: Date): GameForecast | null {
  const from = toUtcHour(startsAt);
  const to = toUtcHour(endsAt);
  const { time, temperature_2m, precipitation_probability, weather_code } = data.hourly;

  const temps: number[] = [];
  let rainChance = 0;
  let worstCode: number | null = null;
  time.forEach((hour, i) => {
    if (hour < from || hour > to) return;
    const temp = temperature_2m[i];
    const rain = precipitation_probability[i];
    const code = weather_code[i];
    if (typeof temp === "number") temps.push(temp);
    if (typeof rain === "number") rainChance = Math.max(rainChance, rain);
    if (typeof code === "number") worstCode = Math.max(worstCode ?? code, code);
  });
  if (temps.length === 0 || worstCode === null) return null;

  return {
    rainChance,
    minTemp: Math.round(Math.min(...temps)),
    maxTemp: Math.round(Math.max(...temps)),
    ...describeWeatherCode(worstCode),
  };
}
