import { describe, expect, it } from "vitest";
import { formatDuration, formatEventDate, initials, isLive } from "@/lib/format";

describe("formatEventDate", () => {
  const now = new Date("2026-12-07T15:00:00-03:00");
  it("labels today and tomorrow in Brasília time", () => {
    expect(formatEventDate("2026-12-07T19:00:00-03:00", now)).toBe("Hoje • 19:00");
    expect(formatEventDate("2026-12-08T08:30:00-03:00", now)).toBe("Amanhã • 08:30");
  });
});

describe("isLive", () => {
  it("is true only between start and end", () => {
    const now = new Date("2026-12-07T20:00:00Z");
    expect(isLive("2026-12-07T19:00:00Z", "2026-12-07T21:00:00Z", now)).toBe(true);
    expect(isLive("2026-12-07T21:00:00Z", "2026-12-07T23:00:00Z", now)).toBe(false);
    expect(isLive("2026-12-07T18:00:00Z", "2026-12-07T20:00:00Z", now)).toBe(false);
  });
});

describe("formatDuration / initials", () => {
  it("formats durations", () => {
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDuration(120)).toBe("2h");
    expect(formatDuration(90)).toBe("1h30");
  });
  it("builds initials", () => {
    expect(initials("mão de seda")).toBe("MD");
    expect(initials(null)).toBe("?");
  });
});
