import { describe, expect, it } from "vitest";
import { computeBadges } from "@/lib/badges";
import { isSameCourt } from "@/lib/courts";
import { summarizePositions } from "@/lib/lineup";

const empty = { finished: 0, arrived: 0, organized: 0, hypeReceived: 0 };

describe("computeBadges", () => {
  it("starts with every badge locked", () => {
    expect(computeBadges(empty).every((b) => !b.earned)).toBe(true);
  });

  it("awards count badges at their target and caps progress", () => {
    const badges = computeBadges({ finished: 12, arrived: 6, organized: 3, hypeReceived: 49 });
    const byId = Object.fromEntries(badges.map((b) => [b.id, b]));
    expect(byId.rookie?.earned).toBe(true);
    expect(byId.court_rat).toMatchObject({ earned: true, progress: 10, target: 10 });
    expect(byId.organizer?.earned).toBe(true);
    expect(byId.hype_king).toMatchObject({ earned: false, progress: 49 });
  });

  it("requires 5 games and 80% check-ins for 'Sempre presente'", () => {
    const reliable = (finished: number, arrived: number) =>
      computeBadges({ ...empty, finished, arrived }).find((b) => b.id === "reliable");
    expect(reliable(4, 4)).toMatchObject({ earned: false, progress: 4, target: 5 });
    expect(reliable(5, 4)).toMatchObject({ earned: true, progress: 80, target: 80 });
    expect(reliable(10, 7)).toMatchObject({ earned: false, progress: 70 });
  });
});

describe("isSameCourt", () => {
  const court = { name: "Praça da Sé", city: "São Paulo", state: "SP", latitude: -23.5503, longitude: -46.6339 };

  it("matches points within 150 m in the same city", () => {
    expect(isSameCourt(court, { ...court, name: "Quadra da Sé", latitude: -23.5512 })).toBe(true);
    expect(isSameCourt(court, { ...court, latitude: -23.5603 })).toBe(false);
  });

  it("falls back to the name when coordinates are missing", () => {
    const noCoords = { ...court, latitude: null, longitude: null };
    expect(isSameCourt(noCoords, { ...court, name: " praça da sé " })).toBe(true);
    expect(isSameCourt(noCoords, { ...court, name: "Outra praça" })).toBe(false);
  });

  it("never matches across cities", () => {
    expect(isSameCourt(court, { ...court, city: "Santos" })).toBe(false);
  });
});

describe("summarizePositions", () => {
  it("counts positions in a fixed order and ignores 'any'", () => {
    expect(summarizePositions(["center", "point_guard", "center", "any", null, "wing"])).toBe(
      "1 armador · 1 ala · 2 pivôs",
    );
  });
  it("is empty when nobody chose a position", () => {
    expect(summarizePositions(["any", null])).toBe("");
  });
});
