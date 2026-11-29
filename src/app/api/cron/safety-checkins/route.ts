import { connection } from "next/server";
import { getDb } from "@/server/db";
import { processMissedCheckins } from "@/server/graphql/modules/safety.resolvers";

/**
 * HTTP exception #5 — scheduled job (e.g. Vercel Cron or Supabase scheduled
 * function every 10 minutes). Protected by CRON_SECRET. Marks overdue safety
 * check-ins as missed and alerts the user and their trusted contact.
 */
export async function GET(request: Request): Promise<Response> {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const processed = await processMissedCheckins(await getDb());
  return Response.json({ ok: true, processed });
}
