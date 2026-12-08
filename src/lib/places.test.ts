import { describe, expect, it } from "vitest";
import { rankSuggestions, stateToUf, toPlaceSuggestion, type PlaceSuggestion } from "@/lib/places";

function feature(properties: Record<string, unknown>, coordinates: number[] = [-46.6339, -23.5503]) {
  return { type: "Feature", geometry: { type: "Point", coordinates }, properties };
}

describe("stateToUf", () => {
  it("maps state names regardless of accents and case", () => {
    expect(stateToUf("São Paulo")).toBe("SP");
    expect(stateToUf("PARAÍBA")).toBe("PB");
    expect(stateToUf("Distrito Federal")).toBe("DF");
  });
  it("returns null for unknown or missing names", () => {
    expect(stateToUf("Buenos Aires")).toBeNull();
    expect(stateToUf(undefined)).toBeNull();
  });
});

describe("toPlaceSuggestion", () => {
  it("builds name, address and coordinates for a place", () => {
    const s = toPlaceSuggestion(
      feature({
        osm_type: "W",
        osm_id: 42,
        osm_key: "leisure",
        name: "Quadra da Praça Roosevelt",
        street: "Rua Augusta",
        housenumber: "100",
        district: "Consolação",
        city: "São Paulo",
        state: "São Paulo",
        countrycode: "BR",
      }, [-46.6484212, -23.5489333]),
    );
    expect(s).toEqual({
      id: "W42",
      name: "Quadra da Praça Roosevelt",
      address: "Rua Augusta, 100, Consolação, São Paulo - SP",
      city: "São Paulo",
      state: "SP",
      latitude: -23.548933,
      longitude: -46.648421,
      kind: "place",
    });
  });

  it("uses the street name itself as the street line for roads", () => {
    const s = toPlaceSuggestion(
      feature({ osm_key: "highway", name: "Avenida Paulista", city: "São Paulo", state: "São Paulo", countrycode: "BR" }),
    );
    expect(s?.kind).toBe("street");
    expect(s?.address).toBe("Avenida Paulista, São Paulo - SP");
  });

  it("rejects places outside Brazil and malformed features", () => {
    expect(toPlaceSuggestion(feature({ name: "Plaza", countrycode: "AR" }))).toBeNull();
    expect(toPlaceSuggestion(feature({ countrycode: "BR" }))).toBeNull();
    expect(toPlaceSuggestion({ properties: { name: "x" } })).toBeNull();
    expect(toPlaceSuggestion(feature({ name: "x" }, [200, 10]))).toBeNull();
  });
});

describe("rankSuggestions", () => {
  const base = { address: "", latitude: 0, longitude: 0, kind: "place" as const };
  const list: PlaceSuggestion[] = [
    { ...base, id: "1", name: "Praça A", address: "Campinas - SP", city: "Campinas", state: "SP" },
    { ...base, id: "2", name: "Praça A", address: "Recife - PE", city: "Recife", state: "PE" },
    { ...base, id: "3", name: "Praça B", address: "São Paulo - SP", city: "São Paulo", state: "SP" },
    { ...base, id: "4", name: "Praça B", address: "São Paulo - SP", city: "São Paulo", state: "SP" },
  ];

  it("filters other states, drops duplicates and puts the selected city first", () => {
    expect(rankSuggestions(list, { city: "sao paulo", state: "SP" }).map((s) => s.id)).toEqual(["3", "1"]);
  });

  it("keeps the original order when no area is selected", () => {
    expect(rankSuggestions(list, {}).map((s) => s.id)).toEqual(["1", "2", "3"]);
  });
});
