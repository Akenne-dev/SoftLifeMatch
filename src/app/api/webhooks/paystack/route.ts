import { getDb } from "@/server/db";
import { env } from "@/server/env";
import { processPaystackEvent, type PaystackEvent } from "@/server/services/billing";
import { reportError } from "@/server/services/observability";
import { verifyPaystackSignature } from "@/server/services/payments";

/**
 * HTTP exception #3 — Paystack webhooks. Paystack calls this URL directly, so
 * it can't be GraphQL. The raw body's HMAC-SHA512 signature is verified before
 * anything is parsed; processing is idempotent (duplicate deliveries are no-ops).
 */
export async function POST(request: Request): Promise<Response> {
  const secret = env().PAYSTACK_SECRET_KEY;
  if (!secret) return Response.json({ error: "Payments are not configured" }, { status: 503 });
  const raw = await request.text();
  if (!verifyPaystackSignature(raw, request.headers.get("x-paystack-signature"), secret)) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }
  try {
    const result = await processPaystackEvent(await getDb(), JSON.parse(raw) as PaystackEvent);
    return Response.json({ ok: true, result });
  } catch (error) {
    reportError(error, { area: "paystack-webhook" });
    return Response.json({ error: "Processing failed" }, { status: 500 });
  }
}
