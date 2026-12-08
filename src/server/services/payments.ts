import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/server/env";
import { notConfigured } from "@/server/graphql/errors";

/**
 * Paystack integration (https://paystack.com/docs/api/).
 *
 * - createCheckout calls "Initialize Transaction" and returns Paystack's hosted
 *   checkout URL. Nothing is marked paid at this point.
 * - Only a webhook whose x-paystack-signature (HMAC-SHA512 of the raw body
 *   with the secret key) verifies can mark a payment SUCCEEDED, and each event
 *   is processed once (payment_events unique key).
 * Without PAYSTACK_SECRET_KEY, checkout reports "not configured" — it never
 * pretends a purchase succeeded.
 */

export function verifyPaystackSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature) return false;
  const expected = createHmac("sha512", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signature, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Asks Paystack directly whether a payment went through. Used when the member comes back from checkout. */
export async function verifyPaystackTransaction(reference: string): Promise<{ id: number | string; status: string; amount: number; currency: string; reference: string } | null> {
  const e = env();
  if (!e.PAYSTACK_SECRET_KEY) throw notConfigured("paystack", "Payments aren't available yet.");
  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${e.PAYSTACK_SECRET_KEY}` } });
  const json = (await res.json()) as { status?: boolean; data?: { id: number | string; status: string; amount: number; currency: string; reference: string } };
  if (!res.ok || !json.status || !json.data) return null;
  return json.data;
}

export async function initializePaystackTransaction(input: {
  email: string;
  amountKobo: number;
  reference: string;
  planCode?: string | null;
  /** Where Paystack sends the member back to. Defaults to the Premium page. */
  returnPath?: string;
  metadata: Record<string, string>;
}): Promise<{ authorizationUrl: string; reference: string }> {
  const e = env();
  if (!e.PAYSTACK_SECRET_KEY) {
    throw notConfigured("paystack", "Payments aren't available yet. Premium plans will open once payments are switched on.");
  }
  const res = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: { Authorization: `Bearer ${e.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: input.email,
      amount: input.amountKobo,
      currency: "NGN",
      reference: input.reference,
      callback_url: `${e.APP_URL}${input.returnPath ?? "/app/premium"}?reference=${encodeURIComponent(input.reference)}`,
      ...(input.planCode ? { plan: input.planCode } : {}),
      metadata: input.metadata,
    }),
  });
  const json = (await res.json()) as { status?: boolean; message?: string; data?: { authorization_url?: string; reference?: string } };
  if (!res.ok || !json.status || !json.data?.authorization_url) {
    throw new Error(`Paystack initialize failed: ${json.message ?? res.status}`);
  }
  return { authorizationUrl: json.data.authorization_url, reference: json.data.reference ?? input.reference };
}
