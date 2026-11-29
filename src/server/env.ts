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
  DEMO_MODE: boolish,

  AUTH_PROVIDER: z.enum(["local", "supabase"]).optional(),
  SESSION_SECRET: optionalString,

  NEXT_PUBLIC_SUPABASE_URL: optionalString,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: optionalString,
  SUPABASE_SERVICE_ROLE_KEY: optionalString,
  SUPABASE_STORAGE_BUCKET: z.string().default("media"),

  STORAGE_PROVIDER: z.enum(["local", "supabase"]).optional(),
  LOCAL_UPLOAD_DIR: z.string().default(".data/uploads"),

  OPENAI_API_KEY: optionalString,
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),

  PAYSTACK_SECRET_KEY: optionalString,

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

export type ServerEnv = z.infer<typeof schema> & {
  demoMode: boolean;
  authProvider: "local" | "supabase";
  storageProvider: "local" | "supabase";
  sessionSecret: string;
  supabaseConfigured: boolean;
  aiConfigured: boolean;
  paymentsConfigured: boolean;
  emailConfigured: boolean;
  smsConfigured: boolean;
  introspection: boolean;
};

function load(): ServerEnv {
  const parsed = schema.safeParse(process.env);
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

  // Demo mode exposes one-click sign-in to demo staff accounts, so in production
  // it is never inferred: it has to be switched on explicitly.
  const demoMode = e.DEMO_MODE ?? (e.DATABASE_PROVIDER === "pglite" && e.NODE_ENV !== "production");

  return {
    ...e,
    demoMode,
    authProvider,
    storageProvider: e.STORAGE_PROVIDER ?? (supabaseConfigured ? "supabase" : "local"),
    sessionSecret,
    supabaseConfigured,
    aiConfigured: Boolean(e.OPENAI_API_KEY),
    paymentsConfigured: Boolean(e.PAYSTACK_SECRET_KEY),
    emailConfigured: Boolean(e.RESEND_API_KEY),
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
