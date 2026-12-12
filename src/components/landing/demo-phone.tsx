import type { CSSProperties } from "react";
import { Bell, CalendarClock, MapPin, Sun } from "lucide-react";
import { cn } from "@/lib/cn";

const CONFIRMED = ["LU", "BI", "JP", "MA", "TH", "CA", "GA"];
/** The last three players join during the load sequence (seconds after paint). */
const JOINING = [
  { initials: "RA", at: 1 },
  { initials: "DU", at: 1.5 },
  { initials: "NI", at: 2 },
];
const CLOSED_AT = 2.2;

const delay = (seconds: number): CSSProperties => ({ animationDelay: `${seconds}s` });

function Avatar({ initials, className, style }: { initials: string; className?: string; style?: CSSProperties }) {
  return (
    <span
      style={style}
      className={cn(
        "grid aspect-square place-items-center rounded-full bg-surface-3 text-[11px] font-bold text-fg",
        className,
      )}
    >
      {initials}
    </span>
  );
}

/**
 * A phone showing one game card whose list fills up to 10/10 and closes:
 * the whole "chamou, fechou" story in three seconds. Pure CSS, plays once.
 */
export function DemoPhone({ className }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="Exemplo de racha no app: Racha de sábado, Praça do Centro, sábado às 9h, 5x5. A lista enche até 10 de 10 confirmados e o racha fecha."
      className={cn(
        "relative w-[272px] rounded-[2.75rem] border-[7px] border-surface-3 bg-bg p-3 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.7)]",
        className,
      )}
    >
      <div className="mx-auto mb-4 h-5 w-24 rounded-full bg-surface-3" />

      <div className="overflow-hidden rounded-3xl bg-surface">
        <div className="relative h-24 bg-brand">
          <svg viewBox="0 0 120 60" className="absolute inset-0 size-full text-white/25" fill="none" stroke="currentColor" strokeWidth={1.5} preserveAspectRatio="xMidYMid slice" aria-hidden>
            <path d="M60 0v60M0 30h120" />
            <circle cx="60" cy="30" r="14" />
          </svg>
          <span className="absolute top-3 left-3 rounded-full bg-black/25 px-2.5 py-1 text-[10px] font-bold text-white">
            5x5 · Intermediário
          </span>
        </div>

        <div className="space-y-3 p-4">
          <div>
            <p className="text-[15px] leading-tight font-extrabold">Racha de sábado</p>
            <p className="mt-1 flex items-center gap-1 text-[11px] text-muted">
              <MapPin className="size-3" aria-hidden /> Praça do Centro
            </p>
          </div>

          <div className="flex gap-1.5 text-[10px] font-semibold">
            <span className="flex items-center gap-1 rounded-full bg-surface-2 px-2 py-1">
              <CalendarClock className="size-3 text-brand" aria-hidden /> Sáb, 09:00
            </span>
            <span className="flex items-center gap-1 rounded-full bg-surface-2 px-2 py-1">
              <Sun className="size-3 text-brand" aria-hidden /> 27° sem chuva
            </span>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold">
              <span className="text-muted">Confirmados</span>
              <span className="relative tabular-nums">
                <span className="lp-out" style={delay(CLOSED_AT - 0.1)}>7/10</span>
                <span className="lp-in absolute right-0 text-brand" style={delay(CLOSED_AT - 0.1)}>
                  10/10
                </span>
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div className="lp-fill h-full rounded-full bg-brand" style={delay(1)} />
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {CONFIRMED.map((i) => (
              <Avatar key={i} initials={i} />
            ))}
            {JOINING.map(({ initials, at }) => (
              <span key={initials} className="relative">
                <span
                  className="lp-out absolute inset-0 rounded-full border border-dashed border-muted/50"
                  style={delay(at)}
                />
                <Avatar initials={initials} className="lp-pop bg-brand text-brand-fg" style={delay(at)} />
              </span>
            ))}
          </div>

          <div className="relative h-9 text-center text-[12px] font-bold">
            <span className="lp-out absolute inset-0 grid place-items-center rounded-full bg-surface-2" style={delay(CLOSED_AT)}>
              Faltam 3 vagas
            </span>
            <span
              className="lp-in absolute inset-0 grid place-items-center rounded-full bg-brand text-brand-fg"
              style={delay(CLOSED_AT)}
            >
              Fechou! Bora jogar
            </span>
          </div>
        </div>
      </div>

      <div
        className="lp-in absolute inset-x-5 top-12 flex items-center gap-2.5 rounded-2xl bg-surface-2/95 p-3 shadow-card backdrop-blur"
        style={delay(CLOSED_AT + 0.8)}
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-brand text-brand-fg">
          <Bell className="size-4" aria-hidden />
        </span>
        <span className="text-[11px] leading-snug">
          <strong className="block">Lista fechada</strong>
          <span className="text-muted">Racha de sábado confirmado, 10/10</span>
        </span>
      </div>
    </div>
  );
}
