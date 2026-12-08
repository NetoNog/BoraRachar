import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Trophy } from "lucide-react";
import { getCurrentProfile } from "@/services/auth.service";
import { getCityLeaderboard } from "@/services/progress.service";
import { BRAZIL_STATES } from "@/lib/domain";
import { levelTitle } from "@/lib/levels";
import { Avatar } from "@/components/ui/avatar";
import { CityFilter } from "@/components/location/city-filter";
import { cn } from "@/lib/cn";

export const metadata = { title: "Ranking" };

const PERIODS = { week: "Semana", month: "Mês", all: "Geral" } as const;
type Period = keyof typeof PERIODS;
type SearchParams = { period?: string; city?: string; state?: string };

const SAO_PAULO_OFFSET_MS = 3 * 60 * 60 * 1000;

/** Start of the current week (Monday) / month in São Paulo time, as an instant. */
function periodStart(period: Period, now: Date): Date {
  if (period === "all") return new Date(0);
  const local = new Date(now.getTime() - SAO_PAULO_OFFSET_MS);
  const start = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
  if (period === "month") start.setUTCDate(1);
  else start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  return new Date(start.getTime() + SAO_PAULO_OFFSET_MS);
}

function isState(value: string | undefined): value is (typeof BRAZIL_STATES)[number] {
  return value !== undefined && (BRAZIL_STATES as readonly string[]).includes(value);
}

const MEDALS = ["🥇", "🥈", "🥉"];

export default async function RankingPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile?.city || !profile.state) redirect("/onboarding");

  const period: Period = params.period && params.period in PERIODS ? (params.period as Period) : "month";
  const browsingOther = isState(params.state) && Boolean(params.city?.trim());
  const city = browsingOther ? params.city!.trim().slice(0, 80) : profile.city;
  const state = browsingOther ? params.state! : profile.state;

  const rows = await getCityLeaderboard(city, state, periodStart(period, new Date()));
  const me = rows.find((r) => r.user_id === profile.id);
  const cityQuery = browsingOther ? `&city=${encodeURIComponent(city)}&state=${state}` : "";

  return (
    <main className="px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-28">
      <header className="flex items-center justify-between gap-3">
        <Link href="/profile" aria-label="Voltar" className="grid size-11 place-items-center rounded-full border border-line bg-surface shadow-card">
          <ArrowLeft className="size-5" />
        </Link>
        <CityFilter city={city} state={state} homeCity={profile.city} homeState={profile.state} basePath="/ranking" />
      </header>

      <h1 className="mt-5 flex items-center gap-2 text-2xl font-extrabold">
        <Trophy className="size-6 text-yellow-500" /> Ranking
      </h1>
      <p className="text-sm text-muted">Quem mais ganhou XP jogando em {city}.</p>

      <nav aria-label="Período" className="mt-4 grid grid-cols-3 gap-2 rounded-full bg-surface-2 p-1">
        {(Object.keys(PERIODS) as Period[]).map((p) => (
          <Link
            key={p}
            href={`/ranking?period=${p}${cityQuery}`}
            aria-current={p === period ? "page" : undefined}
            className={cn(
              "rounded-full py-2 text-center text-sm font-semibold",
              p === period ? "bg-brand text-white shadow-card" : "text-muted",
            )}
          >
            {PERIODS[p]}
          </Link>
        ))}
      </nav>

      {me ? (
        <p className="mt-4 rounded-2xl bg-brand-soft px-4 py-3 text-sm font-semibold text-brand">
          Você está em {me.rank}º com {me.total_xp.toLocaleString("pt-BR")} XP
        </p>
      ) : !browsingOther ? (
        <p className="mt-4 rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted">
          Você ainda não pontuou neste período. Confirme presença e faça o “Cheguei!” no próximo racha.
        </p>
      ) : null}

      {rows.length === 0 ? (
        <p className="mt-8 text-center text-sm text-muted">Ninguém pontuou ainda. Seja o primeiro! 🏀</p>
      ) : (
        <ol className="mt-4 space-y-2">
          {rows.map((row) => (
            <li key={row.user_id}>
              <Link
                href={row.user_id === profile.id ? "/profile" : `/players/${row.user_id}`}
                className={cn(
                  "flex items-center gap-3 rounded-2xl border p-3",
                  row.user_id === profile.id ? "border-brand bg-brand-soft" : "border-line bg-surface",
                )}
              >
                <span className="w-8 text-center text-lg font-extrabold">{MEDALS[row.rank - 1] ?? `${row.rank}º`}</span>
                <Avatar src={row.avatar_url} name={row.username} className="size-10" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{row.username ?? "Jogador"}</span>
                  <span className="block text-xs text-muted">
                    Nível {row.level} · {levelTitle(row.level)}
                  </span>
                </span>
                <span className="text-sm font-extrabold text-brand">{row.total_xp.toLocaleString("pt-BR")} XP</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
