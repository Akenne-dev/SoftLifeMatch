import "server-only";
import { randomUUID } from "node:crypto";

/**
 * Error reporting (Sentry) and product analytics (PostHog), both optional.
 *
 * Sentry: events are sent to the DSN's envelope endpoint over HTTP when
 * SENTRY_DSN is set. PostHog: server events go to the capture API only when
 * POSTHOG_KEY is set AND the user has opted in (privacy_settings.analytics_consent).
 * No personal data (email, phone, names, message content) is ever sent.
 */

function parseDsn(dsn: string): { url: string; publicKey: string } | null {
  try {
    const u = new URL(dsn);
    const projectId = u.pathname.replace(/^\//, "");
    return { url: `${u.protocol}//${u.host}/api/${projectId}/envelope/`, publicKey: u.username };
  } catch {
    return null;
  }
}

export function reportError(error: unknown, context: Record<string, string | number | boolean | undefined> = {}): void {
  const err = error instanceof Error ? error : new Error(String(error));
  if (process.env.NODE_ENV !== "test" || process.env.DEBUG_ERRORS) console.error(`[error] ${err.message}`, context);
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;
  const parsed = parseDsn(dsn);
  if (!parsed) return;
  const eventId = randomUUID().replace(/-/g, "");
  const event = {
    event_id: eventId,
    timestamp: Date.now() / 1000,
    platform: "node",
    level: "error",
    environment: process.env.NODE_ENV,
    tags: context,
    exception: { values: [{ type: err.name, value: err.message, stacktrace: { frames: [] } }] },
  };
  const body = `${JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString() })}\n${JSON.stringify({ type: "event" })}\n${JSON.stringify(event)}`;
  void fetch(parsed.url, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-sentry-envelope",
      "X-Sentry-Auth": `Sentry sentry_version=7, sentry_client=softlifematch/1.0, sentry_key=${parsed.publicKey}`,
    },
    body,
  }).catch(() => undefined);
}

export function trackEvent(distinctId: string, event: string, properties: Record<string, string | number | boolean> = {}, consent = false): void {
  const key = process.env.POSTHOG_KEY;
  if (!key || !consent) return;
  const host = process.env.POSTHOG_HOST ?? "https://eu.i.posthog.com";
  void fetch(`${host}/i/v0/e/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ api_key: key, event, distinct_id: distinctId, properties: { ...properties, $lib: "softlifematch-server" } }),
  }).catch(() => undefined);
}
