import { connection } from "next/server";
import { getYoga } from "@/server/graphql/instance";

/**
 * The primary application API: every read and write the app makes goes
 * through GraphQL here (queries & mutations over POST, subscriptions over
 * Server-Sent Events). See docs/ARCHITECTURE.md → "API policy".
 */
async function handle(request: Request): Promise<Response> {
  await connection(); // always request-time, never prerendered
  const yoga = await getYoga();
  return yoga.fetch(request);
}

export { handle as GET, handle as POST };
