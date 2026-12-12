import { describe, expect, it } from "vitest";
import { isAttendanceOpen, reliabilityRate, reliabilitySummary } from "@/lib/reliability";

describe("reliabilityRate", () => {
  it("hides the rate while the history is too short", () => {
    expect(reliabilityRate({ counted: 0, noShows: 0 })).toBeNull();
    expect(reliabilityRate({ counted: 2, noShows: 1 })).toBeNull();
  });

  it("rounds the share of games the player showed up to", () => {
    expect(reliabilityRate({ counted: 3, noShows: 0 })).toBe(100);
    expect(reliabilityRate({ counted: 3, noShows: 1 })).toBe(67);
    expect(reliabilityRate({ counted: 4, noShows: 4 })).toBe(0);
  });
});

describe("reliabilitySummary", () => {
  it("explains an empty history", () => {
    expect(reliabilitySummary({ counted: 0, noShows: 0 })).toMatch(/sem presença/);
  });

  it("uses singular and plural", () => {
    expect(reliabilitySummary({ counted: 1, noShows: 0 })).toBe("Nunca furou em 1 racha");
    expect(reliabilitySummary({ counted: 12, noShows: 2 })).toBe("Furou 2 de 12 rachas");
  });
});

describe("isAttendanceOpen", () => {
  const startsAt = "2026-12-12T20:00:00.000Z";
  const endsAt = "2026-12-12T22:00:00.000Z";
  const at = (iso: string) => new Date(iso).getTime();

  it("is closed before kick-off", () => {
    expect(isAttendanceOpen(startsAt, endsAt, at("2026-12-12T19:59:59.000Z"))).toBe(false);
  });

  it("opens at kick-off and stays open 48 h after the end", () => {
    expect(isAttendanceOpen(startsAt, endsAt, at(startsAt))).toBe(true);
    expect(isAttendanceOpen(startsAt, endsAt, at("2026-12-14T22:00:00.000Z"))).toBe(true);
  });

  it("closes after the 48 h grace period", () => {
    expect(isAttendanceOpen(startsAt, endsAt, at("2026-12-14T22:00:01.000Z"))).toBe(false);
  });
});
