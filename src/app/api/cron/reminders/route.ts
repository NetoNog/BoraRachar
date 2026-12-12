import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { dispatchDueReminders, dispatchOutbox, runScheduledJobs } from "@/services/notifications.service";

export const dynamic = "force-dynamic";

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const provided = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

/** Called every 5 minutes by pg_cron + pg_net (migration 20261214000000_reminders_pg_cron). */
export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    // Scheduled jobs first: the pushes they queue go out in this same run.
    const jobs = await runScheduledJobs();
    const [reminders, outbox] = await Promise.all([dispatchDueReminders(), dispatchOutbox()]);
    return NextResponse.json({ jobs, reminders, outbox });
  } catch (error) {
    console.error("[cron/reminders]", error);
    return NextResponse.json({ error: "dispatch_failed" }, { status: 500 });
  }
}
