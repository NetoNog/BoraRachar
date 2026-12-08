import { CloudRain } from "lucide-react";
import { getGameForecast } from "@/services/weather.service";
import { RAIN_ALERT_PERCENT } from "@/lib/weather";
import { cn } from "@/lib/cn";

type Props = {
  latitude: number | null;
  longitude: number | null;
  city: string;
  state: string;
  starts_at: string;
  ends_at: string;
};

/** Forecast for the game window. Renders nothing when there is no forecast (too far ahead, ended, offline). */
export async function GameWeather(props: Props) {
  const forecast = await getGameForecast(props);
  if (!forecast) return null;

  const rainy = forecast.rainChance >= RAIN_ALERT_PERCENT;
  const temp = forecast.minTemp === forecast.maxTemp ? `${forecast.maxTemp}°` : `${forecast.minTemp}–${forecast.maxTemp}°`;

  return (
    <section
      aria-label="Previsão do tempo no horário do racha"
      className={cn(
        "flex items-center gap-3 rounded-3xl border p-4",
        rainy ? "border-sky-500/30 bg-sky-500/10" : "border-line bg-surface",
      )}
    >
      <span className="text-3xl" aria-hidden>
        {forecast.emoji}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          {forecast.label} · {temp}
        </p>
        <p className={cn("flex items-center gap-1 text-xs", rainy ? "font-semibold text-sky-500" : "text-muted")}>
          <CloudRain className="size-3.5" />
          {forecast.rainChance}% de chance de chuva no horário do jogo
        </p>
      </div>
      <a
        href="https://open-meteo.com/"
        target="_blank"
        rel="noopener noreferrer"
        className="self-end text-[10px] text-muted underline"
      >
        Open-Meteo
      </a>
    </section>
  );
}
