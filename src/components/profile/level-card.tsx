import { Flame, Sparkles } from "lucide-react";
import { levelProgress, XP_RULES } from "@/lib/levels";

export function LevelCard({ xp, currentStreak, showRules = false }: { xp: number; currentStreak: number; showRules?: boolean }) {
  const progress = levelProgress(xp);

  return (
    <section className="rounded-3xl border border-line bg-surface p-4" aria-label="Nível">
      <div className="flex items-center gap-4">
        <div className="relative grid size-16 shrink-0 place-items-center rounded-full bg-brand text-white shadow-[0_10px_24px_-10px_var(--brand)]">
          <span className="text-[10px] font-semibold opacity-80">NÍVEL</span>
          <span className="-mt-2 text-2xl font-extrabold">{progress.level}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-extrabold">{progress.title}</p>
          <p className="text-xs text-muted">{progress.xp.toLocaleString("pt-BR")} XP no total</p>
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-surface-3"
            role="progressbar"
            aria-label={`Progresso para o nível ${progress.level + 1}`}
            aria-valuemin={0}
            aria-valuemax={progress.levelSpan}
            aria-valuenow={progress.intoLevel}
          >
            <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${Math.round(progress.ratio * 100)}%` }} />
          </div>
          <p className="mt-1 text-[11px] font-semibold text-muted">
            Faltam {progress.toNext.toLocaleString("pt-BR")} XP para o nível {progress.level + 1}
          </p>
        </div>
      </div>

      {currentStreak > 0 ? (
        <p className="mt-3 flex items-center gap-1.5 rounded-2xl bg-brand-soft px-3 py-2 text-xs font-semibold text-brand">
          <Flame className="size-4" fill="currentColor" />
          {currentStreak === 1 ? "Jogou esta semana!" : `${currentStreak} semanas seguidas jogando`}
          {showRules ? " Jogue na próxima para manter a sequência." : ""}
        </p>
      ) : showRules ? (
        <p className="mt-3 rounded-2xl bg-surface-2 px-3 py-2 text-xs text-muted">
          Faça o “Cheguei!” num racha esta semana para começar uma sequência e ganhar bônus.
        </p>
      ) : null}

      {showRules ? (
        <details className="mt-3 text-sm">
          <summary className="flex cursor-pointer items-center gap-1.5 font-semibold">
            <Sparkles className="size-4 text-brand" /> Como ganhar XP
          </summary>
          <ul className="mt-2 space-y-1.5">
            {XP_RULES.map((rule) => (
              <li key={rule.label} className="flex items-center gap-3 text-xs">
                <span className="w-12 shrink-0 rounded-full bg-brand-soft py-0.5 text-center font-bold text-brand">
                  +{rule.points}
                </span>
                <span className="text-muted">{rule.label}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
