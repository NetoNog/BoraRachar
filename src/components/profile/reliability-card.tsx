import { ShieldCheck } from "lucide-react";
import { reliabilityRate, reliabilitySummary, RELIABILITY_MIN_GAMES, type Reliability } from "@/lib/reliability";
import { cn } from "@/lib/cn";

/** Show-up record ("furou" count) as a profile card. */
export function ReliabilityCard({ reliability, className }: { reliability: Reliability; className?: string }) {
  const rate = reliabilityRate(reliability);
  const tone = rate === null || rate >= 90 ? "text-green-500 bg-green-500/15" : rate >= 70 ? "text-yellow-500 bg-yellow-400/15" : "text-red-500 bg-red-500/10";

  return (
    <section className={cn("flex items-center gap-3 rounded-3xl border border-line bg-surface p-4 text-left", className)} aria-label="Palavra de jogador">
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-2xl", tone)}>
        <ShieldCheck className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Palavra de jogador</p>
        <p className="text-xs text-muted">
          {reliabilitySummary(reliability)}
          {rate === null && reliability.counted > 0
            ? ` · a nota aparece a partir de ${RELIABILITY_MIN_GAMES} rachas`
            : ""}
        </p>
      </div>
      {rate !== null ? <span className="text-xl font-extrabold text-brand">{rate}%</span> : null}
    </section>
  );
}
