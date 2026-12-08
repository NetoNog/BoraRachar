import type { Badge } from "@/lib/badges";
import { cn } from "@/lib/cn";

export function BadgeGrid({ badges }: { badges: Badge[] }) {
  const earned = badges.filter((b) => b.earned).length;
  return (
    <section className="rounded-3xl border border-line bg-surface p-4" aria-label="Selos">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Selos</p>
        <span className="text-xs font-bold text-muted">
          {earned}/{badges.length}
        </span>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-2">
        {badges.map((badge) => (
          <li key={badge.id} className={cn("rounded-2xl p-3", badge.earned ? "bg-brand-soft" : "bg-surface-2")}>
            <span className={cn("text-2xl", !badge.earned && "opacity-40 grayscale")} aria-hidden>
              {badge.emoji}
            </span>
            <p className={cn("mt-1 text-sm font-bold", badge.earned ? "text-brand" : "text-fg")}>
              {badge.label}
              <span className="sr-only">{badge.earned ? " (conquistado)" : " (bloqueado)"}</span>
            </p>
            <p className="text-[11px] leading-snug text-muted">{badge.description}</p>
            {!badge.earned ? (
              <div className="mt-2">
                <div
                  className="h-1.5 overflow-hidden rounded-full bg-surface-3"
                  role="progressbar"
                  aria-label={`Progresso de ${badge.label}`}
                  aria-valuemin={0}
                  aria-valuemax={badge.target}
                  aria-valuenow={badge.progress}
                >
                  <div
                    className="h-full rounded-full bg-brand"
                    style={{ width: `${(badge.progress / badge.target) * 100}%` }}
                  />
                </div>
                <p className="mt-1 text-[10px] font-semibold text-muted">
                  {badge.progress}/{badge.target}
                  {badge.id === "reliable" && badge.target === 80 ? "%" : ""}
                </p>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
