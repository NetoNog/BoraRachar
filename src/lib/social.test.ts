import { describe, expect, it } from "vitest";
import { buildIcs, googleCalendarUrl, toCalendarStamp } from "@/lib/calendar";
import { describeWeatherCode, summarizeForecast, toUtcHour } from "@/lib/weather";
import { formatCommentTime, isWallClosed } from "@/lib/format";

const event = {
  id: "8c0c7c55-1111-4222-8333-944444444444",
  title: "Racha, da; Praça",
  location_name: "Praça Roosevelt",
  address: "Rua Augusta, 100",
  starts_at: "2026-12-10T22:00:00.000Z",
  ends_at: "2026-12-11T00:00:00.000Z",
  rules: "21 pontos\nganha fica",
};
const url = "https://pickup.app/events/8c0c7c55-1111-4222-8333-944444444444";

describe("calendar", () => {
  it("formats UTC stamps", () => {
    expect(toCalendarStamp("2026-12-10T22:00:00.000Z")).toBe("20261210T220000Z");
  });

  it("builds a Google Calendar template link", () => {
    const link = new URL(googleCalendarUrl(event, url));
    expect(link.origin + link.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(link.searchParams.get("dates")).toBe("20261210T220000Z/20261211T000000Z");
    expect(link.searchParams.get("text")).toBe("🏀 Racha, da; Praça");
    expect(link.searchParams.get("details")).toContain(url);
  });

  it("builds a valid iCalendar file with escaping, CRLF and folding", () => {
    const ics = buildIcs({ ...event, rules: "x".repeat(200) }, url, new Date("2026-12-07T12:00:00Z"));
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("SUMMARY:🏀 Racha\\, da\\; Praça");
    expect(ics).toContain("DTSTART:20261210T220000Z");
    expect(ics).toContain("TRIGGER:-PT1H");
    for (const line of ics.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });

  it("escapes line breaks in the description", () => {
    expect(buildIcs(event, url)).toContain("DESCRIPTION:21 pontos\\nganha fica");
  });
});

describe("weather", () => {
  const data = {
    hourly: {
      time: ["2026-12-10T21:00", "2026-12-10T22:00", "2026-12-10T23:00", "2026-12-11T00:00", "2026-12-11T01:00"],
      temperature_2m: [26, 24.6, 23.2, 22.4, 21],
      precipitation_probability: [90, 20, 65, null, 100],
      weather_code: [95, 3, 61, 3, 95],
    },
  };

  it("uses only the hours of the game", () => {
    expect(summarizeForecast(data, new Date(event.starts_at), new Date(event.ends_at))).toEqual({
      rainChance: 65,
      minTemp: 22,
      maxTemp: 25,
      emoji: "🌧️",
      label: "Chuva",
    });
  });

  it("returns null when the forecast does not cover the game", () => {
    expect(summarizeForecast(data, new Date("2026-12-20T22:00Z"), new Date("2026-12-20T23:00Z"))).toBeNull();
  });

  it("truncates to the UTC hour", () => {
    expect(toUtcHour(new Date("2026-12-10T22:45:10Z"))).toBe("2026-12-10T22:00");
  });

  it("describes WMO codes", () => {
    expect(describeWeatherCode(0).label).toBe("Céu limpo");
    expect(describeWeatherCode(81).label).toBe("Chuva");
    expect(describeWeatherCode(96).label).toBe("Tempestade");
  });
});

describe("comment time", () => {
  const now = new Date("2026-12-10T22:30:00Z").getTime();
  it("is relative for recent comments", () => {
    expect(formatCommentTime("2026-12-10T22:29:40Z", now)).toBe("agora");
    expect(formatCommentTime("2026-12-10T22:05:00Z", now)).toBe("há 25 min");
  });
  it("shows the time today and the date before", () => {
    expect(formatCommentTime("2026-12-10T19:00:00Z", now)).toBe("16:00");
    expect(formatCommentTime("2026-12-08T19:00:00Z", now)).toBe("08/12 16:00");
  });
  it("closes the wall 24h after the game", () => {
    expect(isWallClosed("2026-12-09T22:00:00Z", new Date(now))).toBe(true);
    expect(isWallClosed("2026-12-10T00:00:00Z", new Date(now))).toBe(false);
  });
});
