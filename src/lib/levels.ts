/** Level n starts at 50·n·(n−1) XP (mirrors public.xp_level). Level 2 = 100, 5 = 1000, 10 = 4500. */
export function xpForLevel(level: number): number {
  return 50 * level * (level - 1);
}

export function levelFromXp(xp: number): number {
  return Math.floor((1 + Math.sqrt(1 + 0.08 * Math.max(xp, 0))) / 2);
}

const TITLES: { from: number; title: string }[] = [
  { from: 1, title: "Calouro" },
  { from: 3, title: "Peladeiro" },
  { from: 6, title: "Rato de quadra" },
  { from: 10, title: "Titular" },
  { from: 15, title: "Craque" },
  { from: 20, title: "Lenda da quadra" },
];

export function levelTitle(level: number): string {
  return [...TITLES].reverse().find((t) => level >= t.from)?.title ?? "Calouro";
}

export type LevelProgress = {
  level: number;
  title: string;
  xp: number;
  /** XP earned inside the current level. */
  intoLevel: number;
  /** XP the current level spans (to reach the next one). */
  levelSpan: number;
  /** XP still missing for the next level. */
  toNext: number;
  ratio: number;
};

export function levelProgress(xp: number): LevelProgress {
  const level = levelFromXp(xp);
  const start = xpForLevel(level);
  const span = xpForLevel(level + 1) - start;
  const intoLevel = Math.max(xp, 0) - start;
  return { level, title: levelTitle(level), xp, intoLevel, levelSpan: span, toNext: span - intoLevel, ratio: intoLevel / span };
}

/** How to earn XP (mirrors the database triggers). */
export const XP_RULES = [
  { points: 100, label: "Amigo convidado que joga o primeiro racha" },
  { points: 100, label: "Missões da semana (até +100 cada)" },
  { points: 50, label: "Fazer o “Cheguei!” na quadra (com localização)" },
  { points: 25, label: "Jogar em semanas seguidas (bônus por semana)" },
  { points: 15, label: "Por jogador que chega no racha que você organizou" },
  { points: 10, label: "Confirmar presença num racha" },
  { points: 2, label: "Por hype recebido no seu racha" },
  { points: 2, label: "Por recado no mural (até 5 por dia)" },
] as const;
