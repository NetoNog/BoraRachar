import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { BRAZIL_STATES } from "@/lib/domain";
import { getCurrentUserId } from "@/services/auth.service";
import { reversePlace, searchPlaces } from "@/services/places.service";
import { DomainError } from "@/services/errors";

export const dynamic = "force-dynamic";

const searchSchema = z.object({
  q: z.string().trim().min(3).max(120),
  city: z.string().trim().min(2).max(80).optional(),
  state: z.enum(BRAZIL_STATES).optional(),
});

const reverseSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});

/** Address autocomplete (OpenStreetMap/Photon) proxied so the client never talks to it directly. */
export async function GET(request: NextRequest) {
  if (!(await getCurrentUserId())) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }

  const params = Object.fromEntries(request.nextUrl.searchParams);
  const isReverse = "lat" in params || "lon" in params;

  try {
    if (isReverse) {
      const parsed = reverseSchema.safeParse(params);
      if (!parsed.success) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
      const place = await reversePlace({ latitude: parsed.data.lat, longitude: parsed.data.lon });
      return NextResponse.json({ place }, { headers: { "Cache-Control": "private, max-age=3600" } });
    }

    const parsed = searchSchema.safeParse(params);
    if (!parsed.success) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
    const places = await searchPlaces(parsed.data);
    return NextResponse.json({ places }, { headers: { "Cache-Control": "private, max-age=3600" } });
  } catch (error) {
    if (error instanceof DomainError && error.code === "places_unavailable") {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("[api/places]", error);
    return NextResponse.json({ error: "unexpected" }, { status: 500 });
  }
}
