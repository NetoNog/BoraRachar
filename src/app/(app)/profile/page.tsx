import Link from "next/link";
import { ChevronRight, LogOut, MapPin, MapPinCheck, Pencil, ShieldAlert, Trophy } from "lucide-react";
import { getCurrentProfile } from "@/services/auth.service";
import { signOut } from "@/app/actions/auth";
import { POSITION_LABELS, SKILL_LABELS } from "@/lib/domain";
import { Avatar } from "@/components/ui/avatar";
import { InstallButton } from "@/components/pwa/install-button";
import { ThemeToggle } from "@/components/pwa/theme-toggle";
import { NewEventAlertsToggle } from "@/components/pwa/new-event-alerts-toggle";
import { listFavoriteCourts } from "@/services/favorites.service";
import { getPlayerProgress, getReliability } from "@/services/progress.service";
import { computeAchievements } from "@/lib/achievements";
import { AchievementGrid } from "@/components/profile/achievement-grid";
import { LevelCard } from "@/components/profile/level-card";
import { ProgressCelebration } from "@/components/profile/progress-celebration";
import { FavoriteCourtsList } from "@/components/profile/favorite-courts-list";
import { ReliabilityCard } from "@/components/profile/reliability-card";

export const metadata = { title: "Perfil" };

export default async function ProfilePage() {
  const profile = (await getCurrentProfile())!;
  const [stats, favorites, reliability] = await Promise.all([
    getPlayerProgress(profile.id),
    listFavoriteCourts(profile.id),
    getReliability(profile.id),
  ]);
  const achievements = computeAchievements(stats);
  const attendance = stats.finished > 0 ? Math.round((stats.arrived / stats.finished) * 100) : null;

  return (
    <main className="px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-28">
      <h1 className="text-2xl font-extrabold">Perfil</h1>

      <section className="mt-6 flex flex-col items-center rounded-4xl border border-line bg-surface p-6 text-center shadow-card">
        <Avatar src={profile.avatar_url} name={profile.username} className="size-24 text-2xl ring-4 ring-brand-soft" />
        <h2 className="mt-3 text-xl font-extrabold">{profile.username}</h2>
        <p className="mt-1 flex items-center gap-1 text-sm text-muted">
          <MapPin className="size-4 text-brand" /> {profile.city}, {profile.state}
        </p>
        <div className="mt-4 flex gap-2">
          <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">{POSITION_LABELS[profile.position]}</span>
          <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-bold">{SKILL_LABELS[profile.skill_level]}</span>
        </div>
      </section>

      <section className="mt-4 flex items-center gap-3 rounded-3xl border border-line bg-surface p-4" aria-label="Presença">
        <span className="grid size-10 place-items-center rounded-2xl bg-green-500/15 text-green-500">
          <MapPinCheck className="size-5" />
        </span>
        <div className="flex-1">
          <p className="font-semibold">Presença na quadra</p>
          <p className="text-xs text-muted">
            {attendance === null
              ? "Seu histórico aparece aqui depois do primeiro racha."
              : `Fez check-in em ${stats.arrived} de ${stats.finished} rachas confirmados`}
          </p>
        </div>
        {attendance !== null ? <span className="text-xl font-extrabold text-brand">{attendance}%</span> : null}
      </section>
      <ReliabilityCard reliability={reliability} className="mt-3" />

      <div className="mt-4 space-y-4">
        <LevelCard xp={profile.xp} currentStreak={stats.currentStreak} showRules />
        <Link href="/ranking" className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4">
          <span className="grid size-10 place-items-center rounded-2xl bg-yellow-400/15 text-yellow-500">
            <Trophy className="size-5" />
          </span>
          <span className="flex-1">
            <span className="block font-semibold">Ranking de {profile.city}</span>
            <span className="block text-xs text-muted">Quem mais ganhou XP este mês</span>
          </span>
          <ChevronRight className="size-5 text-muted" />
        </Link>
        <AchievementGrid achievements={achievements} />
      </div>
      <ProgressCelebration
        userId={profile.id}
        achievements={achievements.map(({ id, emoji, label, tier }) => ({ id, emoji, label, tier }))}
      />

      <div className="mt-6 space-y-3">
        <Link href="/onboarding" className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4">
          <span className="grid size-10 place-items-center rounded-2xl bg-brand-soft text-brand">
            <Pencil className="size-5" />
          </span>
          <span className="flex-1 font-semibold">Editar perfil</span>
          <ChevronRight className="size-5 text-muted" />
        </Link>

        <NewEventAlertsToggle initialEnabled={profile.notify_new_events} city={profile.city ?? "sua cidade"} />

        <FavoriteCourtsList initial={favorites} />

        {profile.is_admin ? (
          <Link href="/admin/reports" className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4">
            <span className="grid size-10 place-items-center rounded-2xl bg-red-500/10 text-red-500">
              <ShieldAlert className="size-5" />
            </span>
            <span className="flex-1 font-semibold">Moderação de fotos</span>
            <ChevronRight className="size-5 text-muted" />
          </Link>
        ) : null}

        <div className="rounded-3xl border border-line bg-surface p-4">
          <p className="mb-3 font-semibold">Aparência</p>
          <ThemeToggle />
        </div>

        <InstallButton />

        <form action={signOut}>
          <button type="submit" className="flex w-full items-center gap-3 rounded-3xl border border-line bg-surface p-4 text-left text-red-500">
            <span className="grid size-10 place-items-center rounded-2xl bg-red-500/10">
              <LogOut className="size-5" />
            </span>
            <span className="flex-1 font-semibold">Sair</span>
          </button>
        </form>
      </div>
    </main>
  );
}
