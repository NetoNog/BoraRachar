import { describe, expect, it } from "vitest";
import { levelFromXp, levelProgress, levelTitle, xpForLevel } from "@/lib/levels";
import { computeAchievements, courtKey, unlockedTiers, weekIndex, weeklyStreaks } from "@/lib/achievements";

describe("levels", () => {
  it("matches the database formula at the thresholds", () => {
    for (let level = 1; level <= 30; level++) {
      expect(levelFromXp(xpForLevel(level))).toBe(level);
      expect(levelFromXp(xpForLevel(level) - 1)).toBe(Math.max(level - 1, 1));
    }
  });

  it("reports progress inside the level", () => {
    expect(levelProgress(150)).toMatchObject({ level: 2, intoLevel: 50, levelSpan: 200, toNext: 150, ratio: 0.25 });
  });

  it("names levels", () => {
    expect(levelTitle(1)).toBe("Calouro");
    expect(levelTitle(6)).toBe("Rato de quadra");
    expect(levelTitle(25)).toBe("Lenda da quadra");
  });
});

const empty = {
  finished: 0,
  arrived: 0,
  organized: 0,
  hypeReceived: 0,
  bestStreak: 0,
  courts: 0,
  followers: 0,
  comments: 0,
  referrals: 0,
};

describe("achievements", () => {
  it("starts locked", () => {
    expect(computeAchievements(empty).every((a) => a.tier === 0)).toBe(true);
    expect(unlockedTiers(computeAchievements(empty))).toEqual({ unlocked: 0, total: 28 });
  });

  it("moves through bronze, silver and gold", () => {
    const tierOf = (finished: number) => computeAchievements({ ...empty, finished }).find((a) => a.id === "games");
    expect(tierOf(9)).toMatchObject({ tier: 0, progress: 9, target: 10 });
    expect(tierOf(10)).toMatchObject({ tier: 1, target: 50 });
    expect(tierOf(100)).toMatchObject({ tier: 3, progress: 100, target: 100 });
  });

  it("needs 80% check-ins over a growing number of games for attendance", () => {
    const attendance = (finished: number, arrived: number) =>
      computeAchievements({ ...empty, finished, arrived }).find((a) => a.id === "attendance");
    expect(attendance(5, 4)?.tier).toBe(1);
    expect(attendance(20, 16)?.tier).toBe(2);
    expect(attendance(20, 15)?.tier).toBe(0);
  });

  it("counts the rookie badge as a single tier", () => {
    const achievements = computeAchievements({ ...empty, finished: 1 });
    expect(achievements.find((a) => a.id === "rookie")?.tier).toBe(3);
    expect(unlockedTiers(achievements).unlocked).toBe(1);
  });
});

describe("weekly streaks", () => {
  it("uses Monday-based weeks in São Paulo time", () => {
    // Sunday 23:30 in São Paulo is Monday 02:30 UTC: still the previous week.
    expect(weekIndex("2026-12-07T02:30:00Z")).toBe(weekIndex("2026-12-01T12:00:00Z"));
    expect(weekIndex("2026-12-07T03:30:00Z")).toBe(weekIndex("2026-12-01T12:00:00Z") + 1);
  });

  it("finds the best and current runs", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    const dates = [
      "2026-10-01T22:00:00Z",
      "2026-10-08T22:00:00Z",
      "2026-10-15T22:00:00Z",
      "2026-12-01T22:00:00Z",
      "2026-12-03T22:00:00Z",
      "2026-12-09T22:00:00Z",
    ];
    expect(weeklyStreaks(dates, now)).toEqual({ best: 3, current: 2 });
    expect(weeklyStreaks(dates, new Date("2026-12-30T12:00:00Z")).current).toBe(0);
    expect(weeklyStreaks([], now)).toEqual({ best: 0, current: 0 });
  });
});

describe("courtKey", () => {
  it("groups nearby points and same-name courts", () => {
    const a = { location_name: "Praça", city: "Recife", latitude: -8.04123, longitude: -34.91234 };
    expect(courtKey(a)).toBe(courtKey({ ...a, latitude: -8.04149 }));
    expect(courtKey({ ...a, latitude: null, longitude: null })).toBe(
      courtKey({ ...a, location_name: " praça ", latitude: null, longitude: null }),
    );
  });
});
