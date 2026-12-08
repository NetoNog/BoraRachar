import { describe, expect, it } from "vitest";
import { googleMapsUrl, parseCoordinates, wazeUrl } from "@/lib/maps";

const withCoords = { address: "Praça da Sé, São Paulo", latitude: -23.5503, longitude: -46.6339 };
const withoutCoords = { address: "Rua A, 10 - Centro", latitude: null, longitude: null };

describe("wazeUrl", () => {
  it("navigates by coordinates when available", () => {
    expect(wazeUrl(withCoords)).toBe("https://waze.com/ul?ll=-23.5503,-46.6339&navigate=yes");
  });
  it("falls back to an encoded address search", () => {
    expect(wazeUrl(withoutCoords)).toBe("https://waze.com/ul?q=Rua%20A%2C%2010%20-%20Centro&navigate=yes");
  });
});

describe("googleMapsUrl", () => {
  it("uses coordinates as the query", () => {
    expect(googleMapsUrl(withCoords)).toBe("https://www.google.com/maps/search/?api=1&query=-23.5503%2C-46.6339");
  });
  it("falls back to the address", () => {
    expect(googleMapsUrl(withoutCoords)).toContain("query=Rua%20A%2C%2010%20-%20Centro");
  });
});

describe("parseCoordinates", () => {
  it.each([
    ["https://www.google.com/maps/place/Quadra/@-23.5614,-46.6559,17z/data=x", -23.5614, -46.6559],
    ["https://www.google.com/maps/place/X/data=!3d-22.9068!4d-43.1729", -22.9068, -43.1729],
    ["https://maps.google.com/?q=-19.9167,-43.9345", -19.9167, -43.9345],
    ["https://waze.com/ul?ll=-15.7801,-47.9292&navigate=yes", -15.7801, -47.9292],
    ["-8.0476, -34.877", -8.0476, -34.877],
  ])("parses %s", (input, latitude, longitude) => {
    expect(parseCoordinates(input)).toEqual({ latitude, longitude });
  });

  it.each(["https://maps.app.goo.gl/abc123", "Rua das Flores, 100", "", "@123,456"])("rejects %s", (input) => {
    expect(parseCoordinates(input)).toBeNull();
  });
});

describe("googleMapsUrl round trip", () => {
  it("is parsed back to the same coordinates", () => {
    expect(parseCoordinates(googleMapsUrl(withCoords))).toEqual({ latitude: -23.5503, longitude: -46.6339 });
  });
});
