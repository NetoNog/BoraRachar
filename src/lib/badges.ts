/** Player history used to award badges (see getPlayerStats). */
export type BadgeStats = {
  /** Finished games the player joined (not as organizer). */
  finished: number;
  /** Of those, games where the player checked in at the court. */
  arrived: number;
  /** Finished, non-cancelled games the player organized. */
  organized: number;
  /** Total hype received on games the player organized. */
  hypeReceived: number;
};

export type Badge = {
  id: "rookie" | "court_rat" | "reliable" | "organizer" | "hype_king";
  emoji: string;
  label: string;
  description: string;
  earned: boolean;
  progress: number;
  target: number;
};

const RELIABLE_MIN_GAMES = 5;
const RELIABLE_RATE = 0.8;

export function computeBadges(stats: BadgeStats): Badge[] {
  const rate = stats.finished > 0 ? stats.arrived / stats.finished : 0;
  const reliableEligible = stats.finished >= RELIABLE_MIN_GAMES;

  const counted = (
    id: Badge["id"],
    emoji: string,
    label: string,
    description: string,
    value: number,
    target: number,
  ): Badge => ({ id, emoji, label, description, earned: value >= target, progress: Math.min(value, target), target });

  return [
    counted("rookie", "🏀", "Estreante", "Jogou o primeiro racha", stats.finished, 1),
    counted("court_rat", "🐀", "Rato de quadra", "Jogou 10 rachas", stats.finished, 10),
    {
      id: "reliable",
      emoji: "✅",
      label: "Sempre presente",
      description: "Fez check-in em 80% dos rachas (mínimo de 5)",
      earned: reliableEligible && rate >= RELIABLE_RATE,
      progress: reliableEligible ? Math.round(rate * 100) : Math.min(stats.finished, RELIABLE_MIN_GAMES),
      target: reliableEligible ? 80 : RELIABLE_MIN_GAMES,
    },
    counted("organizer", "📋", "Organizador", "Organizou 3 rachas", stats.organized, 3),
    counted("hype_king", "🔥", "Rei do Hype", "Recebeu 50 hypes nos rachas que organizou", stats.hypeReceived, 50),
  ];
}
