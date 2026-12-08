import { z } from "zod";
import type { BrazilState } from "@/lib/domain";

/** A place the organizer can pick: fills name, address and exact coordinates. */
export type PlaceSuggestion = {
  id: string;
  name: string;
  address: string;
  city: string | null;
  state: BrazilState | null;
  latitude: number;
  longitude: number;
  kind: "street" | "place";
};

const STATE_BY_NAME: Record<string, BrazilState> = {
  acre: "AC", alagoas: "AL", amapa: "AP", amazonas: "AM", bahia: "BA", ceara: "CE",
  "distrito federal": "DF", "espirito santo": "ES", goias: "GO", maranhao: "MA",
  "mato grosso": "MT", "mato grosso do sul": "MS", "minas gerais": "MG", para: "PA",
  paraiba: "PB", parana: "PR", pernambuco: "PE", piaui: "PI", "rio de janeiro": "RJ",
  "rio grande do norte": "RN", "rio grande do sul": "RS", rondonia: "RO", roraima: "RR",
  "santa catarina": "SC", "sao paulo": "SP", sergipe: "SE", tocantins: "TO",
};

export function normalizeText(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

export function stateToUf(name: string | undefined): BrazilState | null {
  if (!name) return null;
  return STATE_BY_NAME[normalizeText(name)] ?? null;
}

/** Subset of a Photon (OpenStreetMap) GeoJSON feature that we rely on. */
const photonFeatureSchema = z.object({
  geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]).rest(z.number()) }),
  properties: z.object({
    osm_type: z.string().optional(),
    osm_id: z.number().optional(),
    osm_key: z.string().optional(),
    name: z.string().optional(),
    street: z.string().optional(),
    housenumber: z.string().optional(),
    district: z.string().optional(),
    locality: z.string().optional(),
    city: z.string().optional(),
    county: z.string().optional(),
    state: z.string().optional(),
    countrycode: z.string().optional(),
  }),
});

export const photonResponseSchema = z.object({ features: z.array(z.unknown()) });

type PhotonFeature = z.infer<typeof photonFeatureSchema>;

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

/** Maps one Photon feature to a suggestion; null when it is outside Brazil or unusable. */
export function toPlaceSuggestion(raw: unknown): PlaceSuggestion | null {
  const parsed = photonFeatureSchema.safeParse(raw);
  if (!parsed.success) return null;
  const { geometry, properties: p }: PhotonFeature = parsed.data;
  if (p.countrycode && p.countrycode.toUpperCase() !== "BR") return null;

  const [longitude, latitude] = geometry.coordinates;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;

  const isStreet = p.osm_key === "highway";
  const name = (p.name ?? p.street)?.trim();
  if (!name) return null;

  const city = p.city ?? p.county ?? null;
  const state = stateToUf(p.state);
  const street = isStreet ? name : p.street;
  const streetLine = street ? [street, p.housenumber].filter(Boolean).join(", ") : null;
  const neighborhood = p.district ?? p.locality;
  const cityLine = [city, state].filter(Boolean).join(" - ");
  const address = [streetLine, neighborhood, cityLine]
    .filter((part): part is string => Boolean(part))
    .filter((part, index, all) => all.indexOf(part) === index)
    .join(", ");

  return {
    id: `${p.osm_type ?? "x"}${p.osm_id ?? `${latitude},${longitude}`}`,
    name: name.slice(0, 80),
    address: (address || name).slice(0, 200),
    city,
    state,
    latitude: round6(latitude),
    longitude: round6(longitude),
    kind: isStreet ? "street" : "place",
  };
}

/**
 * Keeps suggestions in the selected state, drops duplicates and lists the
 * selected city first (Photon only biases by distance, it does not filter).
 */
export function rankSuggestions(
  suggestions: PlaceSuggestion[],
  area: { city?: string | null; state?: string | null },
): PlaceSuggestion[] {
  const city = area.city ? normalizeText(area.city) : null;
  const seen = new Set<string>();
  const unique = suggestions.filter((s) => {
    if (area.state && s.state && s.state !== area.state) return false;
    const key = `${normalizeText(s.name)}|${normalizeText(s.address)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (!city) return unique;
  const inCity = (s: PlaceSuggestion) => (s.city && normalizeText(s.city) === city ? 0 : 1);
  return unique
    .map((s, index) => ({ s, index }))
    .sort((a, b) => inCity(a.s) - inCity(b.s) || a.index - b.index)
    .map(({ s }) => s);
}
