import type { PlayerPosition } from "@/lib/database.types";

const PLURAL: Record<Exclude<PlayerPosition, "any">, [string, string]> = {
  point_guard: ["armador", "armadores"],
  wing: ["ala", "alas"],
  center: ["pivô", "pivôs"],
};

/** "2 armadores · 1 ala · 3 pivôs" — helps split balanced teams. Players with "any" are left out. */
export function summarizePositions(positions: (PlayerPosition | null)[]): string {
  const counts = new Map<Exclude<PlayerPosition, "any">, number>();
  for (const position of positions) {
    if (!position || position === "any") continue;
    counts.set(position, (counts.get(position) ?? 0) + 1);
  }
  return (Object.keys(PLURAL) as Exclude<PlayerPosition, "any">[])
    .filter((position) => counts.has(position))
    .map((position) => {
      const n = counts.get(position)!;
      const [one, many] = PLURAL[position];
      return `${n} ${n === 1 ? one : many}`;
    })
    .join(" · ");
}
