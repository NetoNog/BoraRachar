import { NextResponse } from "next/server";
import { getCurrentUserId } from "@/services/auth.service";
import { exportMyData } from "@/services/account.service";

export const dynamic = "force-dynamic";

/** LGPD data export: everything stored about the signed-in player, as JSON. */
export async function GET() {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  try {
    const data = await exportMyData(userId);
    const day = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="bora-rachar-meus-dados-${day}.json"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[api/me/export]", error);
    return NextResponse.json({ error: "unexpected" }, { status: 500 });
  }
}
