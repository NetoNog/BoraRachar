const TIME_ZONE = "America/Sao_Paulo";

const dayFormatter = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "2-digit",
  month: "short",
  timeZone: TIME_ZONE,
});
const timeFormatter = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});
const dayKeyFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });

function dayKey(date: Date): string {
  return dayKeyFormatter.format(date);
}

/** "Hoje • 19:00", "Amanhã • 08:30" or "sáb., 12 de dez. • 10:00". */
export function formatEventDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const time = timeFormatter.format(date);
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  if (dayKey(date) === dayKey(now)) return `Hoje • ${time}`;
  if (dayKey(date) === dayKey(tomorrow)) return `Amanhã • ${time}`;
  return `${dayFormatter.format(date)} • ${time}`;
}

export function formatTime(iso: string): string {
  return timeFormatter.format(new Date(iso));
}

export function isLive(startsAt: string, endsAt: string, now: Date = new Date()): boolean {
  const t = now.getTime();
  return new Date(startsAt).getTime() <= t && t < new Date(endsAt).getTime();
}

export function hasStarted(startsAt: string, now: Date = new Date()): boolean {
  return new Date(startsAt).getTime() <= now.getTime();
}

export function hasEnded(endsAt: string, now: Date = new Date()): boolean {
  return new Date(endsAt).getTime() <= now.getTime();
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, "0")}`;
}

export function compactNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

export function initials(name: string | null | undefined): string {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

const shortDateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});

/** "agora", "há 5 min", "19:40" (today) or "08/12 19:40". `nowMs` 0 (SSR) shows the absolute time. */
export function formatCommentTime(iso: string, nowMs: number): string {
  const date = new Date(iso);
  const diffMin = Math.floor((nowMs - date.getTime()) / 60_000);
  if (nowMs > 0 && diffMin < 1) return "agora";
  if (nowMs > 0 && diffMin < 60) return `há ${diffMin} min`;
  if (nowMs > 0 && dayKey(date) === dayKey(new Date(nowMs))) return timeFormatter.format(date);
  return shortDateFormatter.format(date).replace(",", "");
}

/** The wall stays open until 24h after the game ends. */
export function isWallClosed(endsAt: string, now: Date = new Date()): boolean {
  return new Date(endsAt).getTime() < now.getTime() - 24 * 60 * 60 * 1000;
}
