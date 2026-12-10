import "server-only";
import { z } from "zod";

/**
 * Server environment, validated once at start-up.
 *
 * Every external integration is optional: when its credentials are missing the
 * related feature reports "not configured" honestly instead of pretending to
 * work. See docs/ENVIRONMENT.md for the full list.
 */
const boolish = z
  .enum(["true", "false", "1", "0", ""])
  .optional()
  .transform((v) => (v === undefined || v === "" ? undefined : v === "true" || v === "1"));

const optionalString = z
  .string()
  .optional()
  .transform((v) => (v && v.trim().length > 0 ? v.trim() : undefined));

const DEV_ONLY_SESSION_SECRET = "dev-only-insecure-session-secret-change-me-0123456789";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),

  DATABASE_PROVIDER: z.enum(["pglite", "postgres", "supabase"]).default("pglite"),
  DATABASE_URL: optionalString,
  PGLITE_DATA_DIR: z.string().default(".data/pglite"),

  AUTH_PROVIDER: z.enum(["local", "supabase"]).optional(),
  SESSION_SECRET: optionalString,

  NEXT_PUBLIC_SUPABASE_URL: optionalString,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: optionalString,
  SUPABASE_SERVICE_ROLE_KEY: optionalString,
  SUPABASE_STORAGE_BUCKET: z.string().default("media"),

  STORAGE_PROVIDER: z.enum(["local", "supabase", "cloudinary"]).optional(),
  LOCAL_UPLOAD_DIR: z.string().default(".data/uploads"),

  OPENAI_API_KEY: optionalString,
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),

  SERPAPI_API_KEY: optionalString,
  TMDB_API_KEY: optionalString,
  EVENTS_SYNC_HOURS: z.coerce.number().min(1).max(168).default(24),
  EVENTS_CITIES_PER_RUN: z.coerce.number().int().min(1).max(60).default(4),

  PAYSTACK_SECRET_KEY: optionalString,

  CLOUDINARY_URL: optionalString,

  GOOGLE_CLIENT_ID: optionalString,
  GOOGLE_CLIENT_SECRET: optionalString,

  /** Comma-separated. These accounts become admins once their email is confirmed. */
  ADMIN_EMAILS: optionalString,

  BREVO_API_KEY: optionalString,
  RESEND_API_KEY: optionalString,
  EMAIL_FROM: z.string().default("SoftLifeMatch <hello@softlifematch.example>"),

  SMS_PROVIDER: z.enum(["none", "termii", "twilio"]).default("none"),
  TERMII_API_KEY: optionalString,
  TERMII_SENDER_ID: optionalString,

  SENTRY_DSN: optionalString,
  POSTHOG_KEY: optionalString,
  POSTHOG_HOST: z.string().default("https://eu.i.posthog.com"),

  GRAPHQL_MAX_DEPTH: z.coerce.number().int().min(3).max(30).default(12),
  GRAPHQL_MAX_COMPLEXITY: z.coerce.number().int().min(100).max(100000).default(5000),
  ALLOW_INTROSPECTION: boolish,
});

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export type ServerEnv = z.infer<typeof schema> & {
  authProvider: "local" | "supabase";
  storageProvider: "local" | "supabase" | "cloudinary";
  cloudinary: CloudinaryConfig | null;
  googleConfigured: boolean;
  adminEmails: string[];
  sessionSecret: string;
  supabaseConfigured: boolean;
  aiConfigured: boolean;
  paymentsConfigured: boolean;
  emailConfigured: boolean;
  smsConfigured: boolean;
  introspection: boolean;
};

/** "cloudinary://<api_key>:<api_secret>@<cloud_name>", as shown in the Cloudinary console. */
export function parseCloudinaryUrl(value: string): CloudinaryConfig {
  const match = /^(?:CLOUDINARY_URL=)?cloudinary:\/\/([^:@\/\s]+):([^:@\/\s]+)@([A-Za-z0-9_-]+)\/?$/.exec(value.trim());
  if (!match) throw new Error("CLOUDINARY_URL should look like cloudinary://API_KEY:API_SECRET@CLOUD_NAME");
  return { apiKey: match[1]!, apiSecret: match[2]!, cloudName: match[3]! };
}

function load(): ServerEnv {
  // Render tells the app its public address; use it unless APP_URL says otherwise.
  const parsed = schema.safeParse({ ...process.env, APP_URL: process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || undefined });
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  const e = parsed.data;

  const supabaseConfigured = Boolean(
    e.NEXT_PUBLIC_SUPABASE_URL && e.NEXT_PUBLIC_SUPABASE_ANON_KEY && e.SUPABASE_SERVICE_ROLE_KEY,
  );

  if (e.DATABASE_PROVIDER !== "pglite" && !e.DATABASE_URL) {
    throw new Error(`DATABASE_URL is required when DATABASE_PROVIDER=${e.DATABASE_PROVIDER}`);
  }

  const authProvider = e.AUTH_PROVIDER ?? (supabaseConfigured ? "supabase" : "local");
  if (authProvider === "supabase" && !supabaseConfigured) {
    throw new Error("AUTH_PROVIDER=supabase requires NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY");
  }

  if (authProvider === "local" && !e.SESSION_SECRET && e.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET (32+ random characters) is required in production when using local auth");
  }
  const sessionSecret = e.SESSION_SECRET ?? DEV_ONLY_SESSION_SECRET;
  if (sessionSecret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters");
  }

  // A wrong photo setting must not take the whole site down. Uploads are refused
  // until it is fixed, rather than saved somewhere they would be lost.
  let cloudinary: CloudinaryConfig | null = null;
  if (e.CLOUDINARY_URL) {
    try {
      cloudinary = parseCloudinaryUrl(e.CLOUDINARY_URL);
    } catch (error) {
      console.warn(`[config] ${(error as Error).message}. Photo uploads are off until this is fixed.`);
    }
  }
  const storageProvider = e.STORAGE_PROVIDER ?? (e.CLOUDINARY_URL ? "cloudinary" : supabaseConfigured ? "supabase" : "local");
  if (storageProvider === "cloudinary" && !e.CLOUDINARY_URL) console.warn("[config] STORAGE_PROVIDER=cloudinary needs CLOUDINARY_URL. Photo uploads are off.");

  if (e.NODE_ENV === "production") {
    if (e.GOOGLE_CLIENT_ID && !/^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(e.GOOGLE_CLIENT_ID)) {
      console.warn("[config] GOOGLE_CLIENT_ID doesn't look right. It is digits, a dash, letters, then .apps.googleusercontent.com");
    }
    if (cloudinary && /[<>*]/.test(`${cloudinary.apiKey}${cloudinary.apiSecret}${cloudinary.cloudName}`)) {
      console.warn("[config] CLOUDINARY_URL still contains a placeholder or hidden characters. Reveal the API secret before copying it.");
    }
    if (e.DATABASE_PROVIDER === "pglite") console.warn("[config] DATABASE_PROVIDER=pglite: accounts are lost whenever the server restarts. Set a PostgreSQL DATABASE_URL.");
    if (storageProvider === "local") console.warn("[config] Photos are stored on this server's disk and may be lost. Set CLOUDINARY_URL.");
  }

  return {
    ...e,
    authProvider,
    storageProvider,
    cloudinary,
    googleConfigured: authProvider === "local" && Boolean(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET),
    adminEmails: (e.ADMIN_EMAILS ?? "").split(",").map((a) => a.trim().toLowerCase()).filter(Boolean),
    sessionSecret,
    supabaseConfigured,
    aiConfigured: Boolean(e.OPENAI_API_KEY),
    paymentsConfigured: Boolean(e.PAYSTACK_SECRET_KEY),
    emailConfigured: Boolean(e.BREVO_API_KEY || e.RESEND_API_KEY),
    smsConfigured: e.SMS_PROVIDER === "termii" ? Boolean(e.TERMII_API_KEY) : false,
    introspection: e.ALLOW_INTROSPECTION ?? e.NODE_ENV !== "production",
  };
}

let cached: ServerEnv | null = null;

export function env(): ServerEnv {
  if (!cached) cached = load();
  return cached;
}

/** Test helper: re-read process.env (used by integration tests). */
export function resetEnvForTests(): void {
  cached = null;
}
