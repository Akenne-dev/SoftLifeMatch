import "server-only";
import { env } from "@/server/env";
import { reportError } from "./observability";

/**
 * SMS for phone verification. Termii (popular for Nigerian numbers) is wired
 * via its HTTP API; when SMS_PROVIDER=none nothing is sent and callers are told.
 */
export async function sendSms(to: string, message: string): Promise<{ configured: boolean; delivered: boolean }> {
  const e = env();
  if (e.SMS_PROVIDER !== "termii" || !e.TERMII_API_KEY) {
    if (e.NODE_ENV !== "production") console.info(`[sms:not-configured] to=${to} message="${message}"`);
    return { configured: false, delivered: false };
  }
  try {
    const res = await fetch("https://api.ng.termii.com/api/sms/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: e.TERMII_API_KEY,
        to: to.replace(/^\+/, ""),
        from: e.TERMII_SENDER_ID ?? "SoftLife",
        sms: message,
        type: "plain",
        channel: "dnd",
      }),
    });
    if (!res.ok) reportError(new Error(`Termii responded ${res.status}`), { area: "sms" });
    return { configured: true, delivered: res.ok };
  } catch (error) {
    reportError(error, { area: "sms" });
    return { configured: true, delivered: false };
  }
}
