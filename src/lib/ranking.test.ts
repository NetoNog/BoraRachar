import { describe, expect, it } from "vitest";
import { distanceKm, formatDistance, hotScore, parseLatLng, rankByHotness } from "@/lib/ranking";

const now = new Date("2026-12-08T18:00:00Z");
const at = (hours: number) => new Date(now.getTime() + hours * 3600_000).toISOString();
const ev = (id: string, hype: number, inHours: number) => ({
  id,
  hype_count: hype,
  starts_at: at(inHours),
  ends_at: at(inHours + 2),
});

describe("hotScore / rankByHotness", () => {
  it("prefers a moderately hyped game today over a hyped game next week", () => {
    const tonight = ev("tonight", 10, 2);
    const nextWeek = ev("next-week", 40, 24 * 7);
    expect(hotScore(tonight, now)).toBeGreaterThan(hotScore(nextWeek, now));
    expect(rankByHotness([nextWeek, tonight], now).map((e) => e.id)).toEqual(["tonight", "next-week"]);
  });

  it("ranks by hype when games start at the same time", () => {
    expect(rankByHotness([ev("a", 1, 3), ev("b", 9, 3)], now).map((e) => e.id)).toEqual(["b", "a"]);
  });

  it("treats live games as starting now", () => {
    expect(hotScore(ev("live", 5, -1), now)).toBe(hotScore(ev("now", 5, 0), now));
  });

  it("does not mutate the input", () => {
    const list = [ev("a", 1, 3), ev("b", 9, 3)];
    rankByHotness(list, now);
    expect(list.map((e) => e.id)).toEqual(["a", "b"]);
  });
});

describe("distanceKm", () => {
  it("measures São Paulo → Rio at about 360 km", () => {
    const sp = { latitude: -23.5505, longitude: -46.6333 };
    const rio = { latitude: -22.9068, longitude: -43.1729 };
    expect(distanceKm(sp, rio)).toBeGreaterThan(350);
    expect(distanceKm(sp, rio)).toBeLessThan(370);
  });

  it("is zero for the same point", () => {
    expect(distanceKm({ latitude: 1, longitude: 1 }, { latitude: 1, longitude: 1 })).toBe(0);
  });
});

describe("formatDistance / parseLatLng", () => {
  it("formats meters and kilometers in pt-BR", () => {
    expect(formatDistance(0.42)).toBe("400 m");
    expect(formatDistance(0.01)).toBe("50 m");
    expect(formatDistance(3.26)).toBe("3,3 km");
    expect(formatDistance(14.6)).toBe("15 km");
  });

  it("parses valid coordinates and rejects garbage", () => {
    expect(parseLatLng("-23.55,-46.63")).toEqual({ latitude: -23.55, longitude: -46.63 });
    expect(parseLatLng("100,0")).toBeNull();
    expect(parseLatLng("abc")).toBeNull();
    expect(parseLatLng(undefined)).toBeNull();
  });
});
