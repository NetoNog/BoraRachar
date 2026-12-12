import type { GameFormat, PlayerPosition, ReportReason, SkillLevel } from "@/lib/database.types";

export const POSITION_LABELS: Record<PlayerPosition, string> = {
  point_guard: "Armador",
  wing: "Ala",
  center: "Pivô",
  any: "Qualquer posição",
};

export const SKILL_LABELS: Record<SkillLevel, string> = {
  casual: "Casual",
  intermediate: "Intermediário",
  competitive: "Competitivo",
};

export const FORMAT_LABELS: Record<GameFormat, string> = {
  "3x3": "3x3",
  "4x4": "4x4",
  "5x5": "5x5",
  "21": "21",
  other: "Livre",
};

export const POSITIONS = Object.keys(POSITION_LABELS) as PlayerPosition[];
export const SKILLS = Object.keys(SKILL_LABELS) as SkillLevel[];
export const FORMATS = Object.keys(FORMAT_LABELS) as GameFormat[];

export const REMINDER_LEAD_OPTIONS = [15, 30, 60, 120] as const;
export type ReminderLead = (typeof REMINDER_LEAD_OPTIONS)[number];

export const BRAZIL_STATES = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA",
  "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;
export type BrazilState = (typeof BRAZIL_STATES)[number];

/** Feed window: games still running or starting within the next N days. */
export const FEED_WINDOW_DAYS = 7;

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  offensive: "Ofensiva ou humilhante",
  hate: "Discurso de ódio ou preconceito",
  nudity: "Nudez ou conteúdo sexual",
  violence: "Violência",
  other: "Outro motivo",
};
export const REPORT_REASONS = Object.keys(REPORT_REASON_LABELS) as ReportReason[];

/** Distinct reports that take a photo down (mirrors public.is_media_blocked). */
export const REPORT_THRESHOLD = 3;

/** Word the player types to confirm deleting their account. */
export const DELETE_CONFIRMATION = "EXCLUIR";
