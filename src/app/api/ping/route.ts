import { connection } from "next/server";

/**
 * A tiny, public "are you awake?" address. A free monitor (UptimeRobot, cron-job.org) calling
 * this every 5 minutes keeps a free host from going to sleep, so visitors never wait for a cold start.
 * It reads nothing and touches no database.
 */
export async function GET(): Promise<Response> {
  await connection();
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
