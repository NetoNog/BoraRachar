import { NextResponse, type NextRequest } from "next/server";
import { uuidSchema } from "@/lib/validation";
import { buildIcs } from "@/lib/calendar";
import { publicEnv } from "@/lib/env";
import { getCurrentUserId } from "@/services/auth.service";
import { getEventDetail } from "@/services/events.service";

export const dynamic = "force-dynamic";

/** .ics download for Apple Calendar / Outlook. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return NextResponse.json({ error: "invalid_input" }, { status: 400 });

  try {
    const event = await getEventDetail(userId, id.data);
    if (!event || event.cancelled_at) return NextResponse.json({ error: "not_found" }, { status: 404 });

    const ics = buildIcs(event, `${publicEnv.siteUrl()}/events/${event.id}`);
    return new NextResponse(ics, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="racha-${event.id.slice(0, 8)}.ics"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[api/events/calendar]", error);
    return NextResponse.json({ error: "unexpected" }, { status: 500 });
  }
}
