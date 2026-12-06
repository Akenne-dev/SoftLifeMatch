import { connection } from "next/server";
import { getDb } from "@/server/db";
import { getPubSub } from "@/server/graphql/pubsub";
import { sendTimedAnnouncements } from "@/server/services/dailyJobs";
import { sendActivityReminders } from "@/server/services/reminders";

/**
 * Scheduled job (call every 10 to 15 minutes). Protected by CRON_SECRET. Sends
 * due activity reminders, and wakes a sleeping server so they go out on time.
 */
export async function GET(request: Request): Promise<Response> {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = await getDb();
  const sent = await sendActivityReminders(db, getPubSub());
  const announced = await sendTimedAnnouncements(db, getPubSub());
  return Response.json({ ok: true, sent, announced });
}
