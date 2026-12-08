import { describe, expect, it } from "vitest";
import { isSameCourt } from "@/lib/courts";
import { summarizePositions } from "@/lib/lineup";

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
