import { AppError } from "./errors";

/**
 * Fixed-window rate limiter.
 *
 * In-memory per server instance, which is right for a single Node process and
 * for tests. For multiple instances, swap the store for Redis/Upstash behind
 * the same `hit` interface (see docs/ARCHITECTURE.md → Scaling).
 */
interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, b] of buckets) if (b.resetAt <= now) buckets.delete(key);
}

export function hit(key: string, limit: number, windowMs: number, now = Date.now()): { allowed: boolean; retryAfterMs: number } {
  sweep(now);
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterMs: 0 };
  }
  b.count++;
  return { allowed: b.count <= limit, retryAfterMs: Math.max(0, b.resetAt - now) };
}

export const LIMITS = {
  /** Per signed-in session. */
  global: { limit: 600, windowMs: 60_000 },
  /**
   * Per network address. Mobile networks often put many phones behind one address,
   * so this ceiling is much higher than the per-person one above.
   */
  globalAddress: { limit: 6000, windowMs: 60_000 },
  login: { limit: 10, windowMs: 10 * 60_000 },
  register: { limit: 5, windowMs: 60 * 60_000 },
  passwordReset: { limit: 5, windowMs: 60 * 60_000 },
  verification: { limit: 6, windowMs: 60 * 60_000 },
  message: { limit: 40, windowMs: 60_000 },
  like: { limit: 120, windowMs: 60 * 60_000 },
  report: { limit: 20, windowMs: 60 * 60_000 },
  ai: { limit: 40, windowMs: 60 * 60_000 },
  /** Notes sent with a like act as message requests, so they are capped each day to keep spam out. */
  likeNote: { limit: 15, windowMs: 24 * 60 * 60_000 },
  upload: { limit: 30, windowMs: 60 * 60_000 },
  comment: { limit: 60, windowMs: 60 * 60_000 },
  compliment: { limit: 5, windowMs: 24 * 60 * 60_000 },
  activity: { limit: 10, windowMs: 24 * 60 * 60_000 },
  checkout: { limit: 10, windowMs: 60 * 60_000 },
  softcash: { limit: 40, windowMs: 60_000 },
  testPush: { limit: 10, windowMs: 60 * 60_000 },
} as const;

export type LimitName = keyof typeof LIMITS;

export function enforce(name: LimitName, subject: string): void {
  const { limit, windowMs } = LIMITS[name];
  const result = hit(`${name}:${subject}`, limit, windowMs);
  if (!result.allowed) {
    const seconds = Math.ceil(result.retryAfterMs / 1000);
    throw new AppError("RATE_LIMITED", `You're doing that a lot. Please try again in ${seconds > 90 ? `${Math.ceil(seconds / 60)} minutes` : `${seconds} seconds`}.`, {
      retryAfterSeconds: seconds,
    });
  }
}

export function resetRateLimitsForTests(): void {
  buckets.clear();
}
