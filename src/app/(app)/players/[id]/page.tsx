import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, MapPin } from "lucide-react";
import { requireUserId } from "@/services/auth.service";
import { getPlayerProgress, getReliability } from "@/services/progress.service";
import { getFollowCounts, getPlayer, isFollowing } from "@/services/follows.service";
import { uuidSchema } from "@/lib/validation";
import { POSITION_LABELS, SKILL_LABELS } from "@/lib/domain";
import { computeAchievements } from "@/lib/achievements";
import { levelProgress } from "@/lib/levels";
import { Avatar } from "@/components/ui/avatar";
import { AchievementGrid } from "@/components/profile/achievement-grid";
import { LevelCard } from "@/components/profile/level-card";
import { FollowButton } from "@/components/players/follow-button";
import { ReportMediaButton } from "@/components/moderation/report-media-button";
import { ReliabilityCard } from "@/components/profile/reliability-card";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return { title: "Jogador" };
  const player = await getPlayer(id.data);
  return { title: player?.username ?? "Jogador" };
}

export default async function PlayerPage({ params }: Props) {
  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) notFound();

  const viewerId = await requireUserId();
  if (id.data === viewerId) redirect("/profile");

  const player = await getPlayer(id.data);
  if (!player) notFound();

  const [stats, counts, following, reliability] = await Promise.all([
    getPlayerProgress(player.id),
    getFollowCounts(player.id),
    isFollowing(viewerId, player.id),
    getReliability(player.id),
  ]);
  const attendance = stats.finished > 0 ? Math.round((stats.arrived / stats.finished) * 100) : null;
  const name = player.username ?? "Jogador";

  return (
    <main className="px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-28">
      <Link
        href="/"
        aria-label="Voltar"
        className="grid size-11 place-items-center rounded-full border border-line bg-surface shadow-card"
      >
        <ArrowLeft className="size-5" />
      </Link>

      <section className="mt-4 flex flex-col items-center rounded-4xl border border-line bg-surface p-6 text-center shadow-card">
        <div className="relative">
          <Avatar src={player.avatar_url} name={name} className="size-24 text-2xl ring-4 ring-brand-soft" />
          {player.avatar_url ? (
            <span className="absolute -right-2 -bottom-1">
              <ReportMediaButton targetType="avatar" targetId={player.id} mediaUrl={player.avatar_url} variant="icon" />
            </span>
          ) : null}
        </div>
        <h1 className="mt-3 text-xl font-extrabold">{name}</h1>
        <p className="text-xs font-bold text-brand">
          Nível {levelProgress(player.xp).level} · {levelProgress(player.xp).title}
        </p>
        {player.city ? (
          <p className="mt-1 flex items-center gap-1 text-sm text-muted">
            <MapPin className="size-4 text-brand" /> {player.city}, {player.state}
          </p>
        ) : null}
        <div className="mt-4 flex gap-2">
          <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">{POSITION_LABELS[player.position]}</span>
          <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-bold">{SKILL_LABELS[player.skill_level]}</span>
        </div>

        <dl className="mt-5 grid w-full grid-cols-3 gap-2 text-center">
          <div>
            <dt className="text-[11px] text-muted">Seguidores</dt>
            <dd className="text-lg font-extrabold">{counts.followers}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-muted">Rachas</dt>
            <dd className="text-lg font-extrabold">{stats.finished}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-muted">Presença</dt>
            <dd className="text-lg font-extrabold">{attendance === null ? "–" : `${attendance}%`}</dd>
          </div>
        </dl>

        <div className="mt-5 w-full">
          <FollowButton playerId={player.id} playerName={name} initialFollowing={following} />
        </div>
      </section>

      <ReliabilityCard reliability={reliability} className="mt-4" />
      <div className="mt-4">
        <LevelCard xp={player.xp} currentStreak={stats.currentStreak} />
      </div>
      <div className="mt-4">
        <AchievementGrid achievements={computeAchievements(stats)} />
      </div>
    </main>
  );
}
