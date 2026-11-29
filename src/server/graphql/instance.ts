import "server-only";
import { createLocalAuthProvider, createSupabaseAuthProvider } from "@/server/auth/providers";
import { getDb } from "@/server/db";
import { env } from "@/server/env";
import { getPubSub } from "./pubsub";
import { createYogaServer } from "./server";

type YogaServer = ReturnType<typeof createYogaServer>;

declare global {
  var __softlifeYoga: Promise<YogaServer> | undefined;
}

/** One Yoga instance per server process (survives hot reloads in development). */
export function getYoga(): Promise<YogaServer> {
  if (!globalThis.__softlifeYoga) {
    globalThis.__softlifeYoga = (async () => {
      const e = env();
      const db = await getDb();
      const auth = e.authProvider === "supabase" ? await createSupabaseAuthProvider(e) : createLocalAuthProvider(db, e);
      return createYogaServer({ db, env: e, auth, pubsub: getPubSub() });
    })().catch((error) => {
      globalThis.__softlifeYoga = undefined;
      throw error;
    });
  }
  return globalThis.__softlifeYoga;
}
