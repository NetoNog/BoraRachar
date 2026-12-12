/** Games with a known outcome (organizer mark or GPS arrival) and how many were no-shows. */
export type Reliability = { counted: number; noShows: number };

/** Below this many games with a known outcome the rate is not shown: too little history. */
export const RELIABILITY_MIN_GAMES = 3;

/** How long after the end the organizer can still mark presence (mirrors public.mark_attendance). */
export const ATTENDANCE_GRACE_MS = 48 * 60 * 60 * 1000;

/** Share of games the player showed up to, in %, or null while the history is too short. */
export function reliabilityRate({ counted, noShows }: Reliability): number | null {
  if (counted < RELIABILITY_MIN_GAMES) return null;
  return Math.round(((counted - noShows) / counted) * 100);
}

/** One line for profiles: "Furou 1 de 12 rachas", "Nunca furou em 12 rachas"… */
export function reliabilitySummary({ counted, noShows }: Reliability): string {
  if (counted === 0) return "Ainda sem presença registrada pelos organizadores.";
  const games = `${counted} ${counted === 1 ? "racha" : "rachas"}`;
  return noShows === 0 ? `Nunca furou em ${games}` : `Furou ${noShows} de ${games}`;
}

/** Whether the organizer can mark presence now: from kick-off until 48 h after the end. */
export function isAttendanceOpen(startsAt: string, endsAt: string, now: number): boolean {
  return now >= new Date(startsAt).getTime() && now <= new Date(endsAt).getTime() + ATTENDANCE_GRACE_MS;
}
