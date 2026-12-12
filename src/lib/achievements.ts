import { normalizeText } from "@/lib/places";

/** History used to unlock achievements (see getAchievementStats). */
export type AchievementStats = {
  /** Finished games the player joined (not as organizer). */
  finished: number;
  /** Of those, games where the player checked in at the court. */
  arrived: number;
  /** Finished, non-cancelled games the player organized. */
  organized: number;
  /** Total hype received on games the player organized. */
  hypeReceived: number;
  /** Longest run of consecutive weeks with a "Cheguei!". */
  bestStreak: number;
  /** Different courts where the player checked in. */
  courts: number;
  followers: number;
  comments: number;
  /** Invited friends who already checked in at a court. */
  referrals: number;
};

export type Tier = 0 | 1 | 2 | 3;
export const TIER_LABELS = ["Bloqueada", "Bronze", "Prata", "Ouro"] as const;

type Definition = {
  id: string;
  emoji: string;
  label: string;
  /** Uses {n} for the target of the next tier. */
  description: string;
  targets: [number, number, number];
  value: (s: AchievementStats) => number;
  unit?: string;
};

const ATTENDANCE_MIN_GAMES = [5, 20, 50] as const;

const DEFINITIONS: Definition[] = [
  {
    id: "games",
    emoji: "🏀",
    label: "Rato de quadra",
    description: "Jogue {n} rachas",
    targets: [10, 50, 100],
    value: (s) => s.finished,
  },
  {
    id: "streak",
    emoji: "📅",
    label: "Sem faltar",
    description: "Faça check-in {n} semanas seguidas",
    targets: [3, 8, 20],
    value: (s) => s.bestStreak,
  },
  {
    id: "explorer",
    emoji: "🧭",
    label: "Explorador",
    description: "Jogue em {n} quadras diferentes",
    targets: [3, 10, 25],
    value: (s) => s.courts,
  },
  {
    id: "host",
    emoji: "📋",
    label: "Organizador",
    description: "Organize {n} rachas",
    targets: [3, 10, 30],
    value: (s) => s.organized,
  },
  {
    id: "hype",
    emoji: "🔥",
    label: "Rei do Hype",
    description: "Receba {n} hypes nos seus rachas",
    targets: [50, 250, 1000],
    value: (s) => s.hypeReceived,
  },
  {
    id: "popular",
    emoji: "⭐",
    label: "Popular",
    description: "Tenha {n} seguidores",
    targets: [5, 25, 100],
    value: (s) => s.followers,
  },
  {
    id: "recruiter",
    emoji: "🤝",
    label: "Recrutador",
    description: "Traga {n} amigos que joguem um racha",
    targets: [1, 5, 20],
    value: (s) => s.referrals,
  },
  {
    id: "talker",
    emoji: "💬",
    label: "Resenha",
    description: "Mande {n} recados no mural",
    targets: [10, 50, 200],
    value: (s) => s.comments,
  },
];

export type Achievement = {
  id: string;
  emoji: string;
  label: string;
  description: string;
  tier: Tier;
  /** Progress towards the next tier (or the last one when maxed). */
  progress: number;
  target: number;
  unit: string;
};

function tierFor(value: number, targets: readonly number[]): Tier {
  return targets.filter((t) => value >= t).length as Tier;
}

export function computeAchievements(stats: AchievementStats): Achievement[] {
  const counted = DEFINITIONS.map((d): Achievement => {
    const value = d.value(stats);
    const tier = tierFor(value, d.targets);
    const target = d.targets[Math.min(tier, 2)]!;
    return {
      id: d.id,
      emoji: d.emoji,
      label: d.label,
      description: d.description.replace("{n}", String(target)),
      tier,
      progress: Math.min(value, target),
      target,
      unit: d.unit ?? "",
    };
  });

  // "Sempre presente": 80%+ check-ins over a minimum number of games per tier.
  const rate = stats.finished > 0 ? stats.arrived / stats.finished : 0;
  const attendanceTier = (rate >= 0.8 ? ATTENDANCE_MIN_GAMES.filter((min) => stats.finished >= min).length : 0) as Tier;
  const nextMin = ATTENDANCE_MIN_GAMES[Math.min(attendanceTier, 2)] ?? 50;
  const attendance: Achievement = {
    id: "attendance",
    emoji: "✅",
    label: "Sempre presente",
    description: `Faça check-in em 80% dos rachas (mínimo de ${nextMin})`,
    tier: attendanceTier,
    progress: Math.min(stats.finished, nextMin),
    target: nextMin,
    unit: "",
  };

  const rookie: Achievement = {
    id: "rookie",
    emoji: "🎉",
    label: "Estreante",
    description: "Jogue o primeiro racha",
    tier: stats.finished >= 1 ? 3 : 0,
    progress: Math.min(stats.finished, 1),
    target: 1,
    unit: "",
  };

  return [rookie, ...counted.slice(0, 1), attendance, ...counted.slice(1)];
}

/** Total unlocked tiers, e.g. for "12/24 conquistas". */
export function unlockedTiers(achievements: Achievement[]): { unlocked: number; total: number } {
  return {
    unlocked: achievements.reduce((sum, a) => sum + (a.id === "rookie" ? (a.tier ? 1 : 0) : a.tier), 0),
    total: achievements.reduce((sum, a) => sum + (a.id === "rookie" ? 1 : 3), 0),
  };
}

// ---------------------------------------------------------------------------
// History helpers
// ---------------------------------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;
/** Brazil has no DST since 2019: São Paulo is always UTC−3. */
const SAO_PAULO_OFFSET_MS = -3 * 60 * 60 * 1000;

/** Monday-based week number in São Paulo time (1970-01-01 was a Thursday). */
export function weekIndex(iso: string): number {
  const localDays = Math.floor((new Date(iso).getTime() + SAO_PAULO_OFFSET_MS) / DAY_MS);
  return Math.floor((localDays + 3) / 7);
}

/** Consecutive weeks with at least one game: best ever and the current run (this or last week). */
export function weeklyStreaks(dates: string[], now: Date = new Date()): { best: number; current: number } {
  const weeks = [...new Set(dates.map(weekIndex))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  weeks.forEach((week, i) => {
    run = i > 0 && week === weeks[i - 1]! + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  const thisWeek = weekIndex(now.toISOString());
  const last = weeks.at(-1);
  const current = last !== undefined && thisWeek - last <= 1 ? run : 0;
  return { best, current };
}

/** Same court ≈ same point (~100 m grid) or, without coordinates, same name in the city. */
export function courtKey(court: { location_name: string; city: string; latitude: number | null; longitude: number | null }): string {
  if (court.latitude !== null && court.longitude !== null) {
    return `${court.latitude.toFixed(3)},${court.longitude.toFixed(3)}`;
  }
  return `${normalizeText(court.city)}|${normalizeText(court.location_name)}`;
}
