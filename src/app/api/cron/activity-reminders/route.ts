import { connection } from "next/server";
import { getDb } from "@/server/db";
import { getPubSub } from "@/server/graphql/pubsub";
import { sendComebackEmails, sendComebackPushes, sendTimedAnnouncements } from "@/server/services/dailyJobs";
import { env } from "@/server/env";
import { maybeSyncEvents } from "@/server/services/events/sync";
import { reportError } from "@/server/services/observability";
import { sendActivityReminders } from "@/server/services/reminders";

/**
 * Scheduled job (call every 10 to 15 minutes). Protected by CRON_SECRET. Sends
 * due activity reminders, and wakes a sleeping server so they go out on time.
 * About once a day it also refreshes public events (in the background, so this answers quickly).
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
  void sendComebackEmails(db).catch((error) => reportError(error, { area: "comeback-email" }));
  void sendComebackPushes(db, getPubSub()).catch((error) => reportError(error, { area: "comeback-push" }));
  void maybeSyncEvents(db, env().EVENTS_SYNC_HOURS, undefined, env().EVENTS_CITIES_PER_RUN).catch((error) => reportError(error, { area: "event-sync" }));
  return Response.json({ ok: true, sent, announced });
}
