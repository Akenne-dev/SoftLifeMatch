import { createPubSub } from "graphql-yoga";
import { createLocalAuthProvider } from "@/server/auth/providers";
import { createDatabase } from "@/server/db/database";
import { createPGliteDriver, createPostgresDriver } from "@/server/db/drivers";
import { runMigrations } from "@/server/db/migrate";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, ensureDemoSeed } from "../fixtures/seed";
import type { Database, Driver } from "@/server/db/types";
import { env, resetEnvForTests, type ServerEnv } from "@/server/env";
import type { PubSubTopics } from "@/server/graphql/pubsub";
import { resetRateLimitsForTests } from "@/server/graphql/rateLimit";
import { createYogaServer } from "@/server/graphql/server";

/**
 * Spins up the REAL server stack against a fresh in-memory PostgreSQL (PGlite)
 * with all migrations and RLS policies applied. No mocks of our own code.
 */
export interface TestApp {
  db: Database;
  env: ServerEnv;
  yoga: ReturnType<typeof createYogaServer>;
  client: () => TestClient;
  close: () => Promise<void>;
}

export interface GqlResult<T> {
  data?: T;
  errors?: { message: string; extensions?: { code?: string; fieldErrors?: Record<string, string> } }[];
  status: number;
}

export class TestClient {
  private cookies = new Map<string, string>();
  /** Each simulated device gets its own IP, like real users (rate limits are per IP). */
  readonly ip = `10.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
  constructor(private readonly yoga: TestApp["yoga"]) {}

  async gql<T = Record<string, unknown>>(query: string, variables: Record<string, unknown> = {}, headers: Record<string, string> = {}): Promise<GqlResult<T>> {
    const cookie = [...this.cookies.entries()].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("; ");
    const res = await this.yoga.fetch("http://localhost/api/graphql", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": this.ip, ...(cookie ? { cookie } : {}), ...headers },
      body: JSON.stringify({ query, variables }),
    });
    for (const line of res.headers.getSetCookie()) {
      const [pair, ...attrs] = line.split(";");
      const idx = pair!.indexOf("=");
      const name = pair!.slice(0, idx).trim();
      const value = decodeURIComponent(pair!.slice(idx + 1));
      if (attrs.some((a) => /max-age=0/i.test(a)) || value === "") this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    const json = (await res.json()) as GqlResult<T>;
    return { ...json, status: res.status };
  }

  /** Throws with the first GraphQL error, for concise happy-path tests. */
  async ok<T = Record<string, unknown>>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
    const r = await this.gql<T>(query, variables);
    if (r.errors?.length) throw new Error(`${r.errors[0]!.extensions?.code ?? "ERROR"}: ${r.errors[0]!.message}`);
    return r.data as T;
  }
}

/**
 * Optional: run the same suite against a real PostgreSQL server.
 *   TEST_DATABASE_URL=postgresql://postgres:pw@localhost:5432/postgres npm test
 * Each test app gets its own new database, dropped on close. Use a disposable server only.
 */
async function createThrowawayPostgres(adminUrl: string): Promise<Driver> {
  const name = `slm_test_${process.pid}_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  const admin = await createPostgresDriver(adminUrl);
  await admin.exec(`create database ${name}`);
  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  const driver = await createPostgresDriver(url.toString());
  return {
    ...driver,
    async close() {
      await driver.close();
      await admin.exec(`drop database ${name} with (force)`);
      await admin.close();
    },
  };
}

export async function createTestApp(opts: { seed?: boolean } = {}): Promise<TestApp> {
  resetEnvForTests();
  resetRateLimitsForTests();
  const driver = process.env.TEST_DATABASE_URL ? await createThrowawayPostgres(process.env.TEST_DATABASE_URL) : await createPGliteDriver(null);
  await runMigrations(driver, { includeLocalShim: true });
  const db = createDatabase(driver);
  if (opts.seed) await ensureDemoSeed(db);
  const e = env();
  const yoga = createYogaServer({ db, env: e, auth: createLocalAuthProvider(db, e), pubsub: createPubSub<PubSubTopics>() });
  return { db, env: e, yoga, client: () => new TestClient(yoga), close: () => db.close() };
}

let counter = 0;
export function uniqueEmail(prefix = "user"): string {
  counter += 1;
  return `${prefix}.${Date.now()}.${counter}@example.com`;
}

export const REGISTER = /* GraphQL */ `
  mutation Register($input: RegisterInput!) {
    register(input: $input) {
      viewer {
        id
        email
        onboardingCompleted
      }
      requiresEmailConfirmation
    }
  }
`;

export const ONBOARD = /* GraphQL */ `
  mutation Onboard($input: OnboardingInput!) {
    completeOnboarding(input: $input) {
      id
      onboardingCompleted
    }
  }
`;

export async function registerAndOnboard(
  app: TestApp,
  opts: { name?: string; city?: string; dating?: boolean; friendship?: boolean; intentions?: string[]; gender?: string; interests?: number; energy?: number[] } = {},
) {
  const client = app.client();
  const email = uniqueEmail((opts.name ?? "user").toLowerCase().replace(/[^a-z0-9]/g, "") || "user");
  const reg = await client.ok<{ register: { viewer: { id: string } } }>(REGISTER, {
    input: { email, password: "softlife-pass-123", displayName: opts.name ?? "Test User", dateOfBirth: "1998-05-12", acceptTerms: true },
  });
  const interests = await client.ok<{ interests: { id: string; category: string }[] }>(`{ interests { id category } }`);
  // Up to two from each topic, as the product allows.
  const allowed = interests.interests.filter((i, at, all) => all.slice(0, at).filter((x) => x.category === i.category).length < 2);
  await client.ok(ONBOARD, {
    input: {
      profile: {
        city: opts.city ?? "Lagos",
        gender: opts.gender ?? "WOMAN",
        bio: "Testing SoftLifeMatch with a reasonably long bio.",
        datingEnabled: opts.dating ?? true,
        friendshipEnabled: opts.friendship ?? true,
        communicationStyle: "TEXTER",
      },
      intentions: opts.intentions ?? ["SLOW_DATING"],
      energyLevels: opts.energy ?? [5, 6],
      interestIds: allowed.slice(0, opts.interests ?? 5).map((i) => i.id),
      prompts: [{ key: "ideal_weekend", answer: "Brunch and a long walk." }],
    },
  });
  return { client, id: reg.register.viewer.id, email };
}

/** Signs in as one of the sample accounts from the test fixture. */
export async function signInAs(app: TestApp, account: keyof typeof DEMO_ACCOUNTS): Promise<TestClient> {
  const client = app.client();
  await client.ok(`mutation($i: LoginInput!) { login(input: $i) { viewer { id } } }`, { i: { email: DEMO_ACCOUNTS[account], password: DEMO_PASSWORD } });
  return client;
}

/** The link or code in the latest message sent to an address or phone number. */
export function lastMessageTo(to: string): string {
  const found = [...globalThis.__outbox].reverse().find((m) => m.to.toLowerCase() === to.toLowerCase());
  if (!found) throw new Error(`Nothing was sent to ${to}`);
  return found.text;
}

export function tokenFrom(text: string): string {
  return /token=([A-Za-z0-9_-]+)/.exec(text)![1]!;
}
