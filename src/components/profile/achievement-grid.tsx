import { TIER_LABELS, unlockedTiers, type Achievement } from "@/lib/achievements";
import { cn } from "@/lib/cn";

const TIER_STYLES = [
  "bg-surface-2",
  "bg-amber-700/15 ring-1 ring-amber-700/30",
  "bg-slate-400/15 ring-1 ring-slate-400/40",
  "bg-yellow-400/15 ring-1 ring-yellow-400/50",
] as const;

const TIER_TEXT = ["text-muted", "text-amber-700", "text-slate-400", "text-yellow-500"] as const;

export function AchievementGrid({ achievements }: { achievements: Achievement[] }) {
  const { unlocked, total } = unlockedTiers(achievements);
  return (
    <section className="rounded-3xl border border-line bg-surface p-4" aria-label="Conquistas">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Conquistas</p>
        <span className="text-xs font-bold text-muted">
          {unlocked}/{total}
        </span>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-2">
        {achievements.map((a) => {
          const maxed = a.tier === 3;
          return (
            <li key={a.id} className={cn("rounded-2xl p-3", TIER_STYLES[a.tier])}>
              <div className="flex items-start justify-between">
                <span className={cn("text-2xl", a.tier === 0 && "opacity-40 grayscale")} aria-hidden>
                  {a.emoji}
                </span>
                {a.tier > 0 && a.id !== "rookie" ? (
                  <span className={cn("text-[10px] font-extrabold uppercase", TIER_TEXT[a.tier])}>{TIER_LABELS[a.tier]}</span>
                ) : null}
              </div>
              <p className="mt-1 text-sm font-bold">
                {a.label}
                <span className="sr-only">{a.tier > 0 ? ` (${TIER_LABELS[a.tier]})` : " (bloqueada)"}</span>
              </p>
              <p className="text-[11px] leading-snug text-muted">{maxed ? "Nível máximo!" : a.description}</p>
              {!maxed ? (
                <div className="mt-2">
                  <div
                    className="h-1.5 overflow-hidden rounded-full bg-surface-3"
                    role="progressbar"
                    aria-label={`Progresso de ${a.label}`}
                    aria-valuemin={0}
                    aria-valuemax={a.target}
                    aria-valuenow={a.progress}
                  >
                    <div className="h-full rounded-full bg-brand" style={{ width: `${(a.progress / a.target) * 100}%` }} />
                  </div>
                  <p className="mt-1 text-[10px] font-semibold text-muted">
                    {a.progress}/{a.target}
                  </p>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
