import { z } from "zod";
import { INTENTION_INFO, PROFILE_PROMPTS, type Intention } from "@/lib/constants";
import { scoreCompatibility } from "@/server/domain/compatibility";
import { seededRandom } from "@/server/domain/ranking";
import { aiFlagsText, generateSuggestions } from "@/server/services/ai";
import { loadCompatProfiles } from "@/server/services/discovery";
import { requireOnboarded, type GraphQLContext } from "../context";
import { badInput, guard, notFound } from "../errors";
import type { AiSuggestions, Resolvers } from "../generated/resolvers-types";
import { enforce } from "../rateLimit";
import { assertUuid, parseInput } from "../util";

/**
 * Cupid AI. Suggestions only: the user always edits and sends things
 * themselves. Context sent to the model is limited to public profile details
 * (never email, phone, date of birth, location coordinates or messages).
 */

const TEMPLATE_NOTICE = "Cupid AI isn't switched on yet, so these are built-in suggestions.";

function result(ai: string[] | null, fallback: string[]): AiSuggestions {
  if (ai && ai.length > 0) return { suggestions: ai, source: "AI", notice: "Suggestions only. Edit them to sound like you." };
  return { suggestions: fallback, source: "TEMPLATE", notice: TEMPLATE_NOTICE };
}

async function publicSummary(ctx: GraphQLContext, userId: string) {
  const [profile, interests, intentions, prompts] = await Promise.all([
    ctx.loaders.profile.load(userId),
    ctx.loaders.interests.load(userId),
    ctx.loaders.intentions.load(userId),
    ctx.loaders.prompts.load(userId),
  ]);
  if (!profile) return null;
  return {
    name: profile.display_name,
    city: profile.city,
    occupation: profile.occupation,
    bio: profile.bio,
    interests: interests.map((i) => i.name),
    lookingFor: intentions.map((i) => INTENTION_INFO[i.intention as Intention]?.label ?? i.intention),
    prompts: prompts.map((p) => ({ prompt: PROFILE_PROMPTS.find((t) => t.key === p.prompt_key)?.prompt ?? p.prompt_key, answer: p.answer })),
  };
}

function pick<T>(items: T[], n: number, seed: string): T[] {
  const rand = seededRandom(seed);
  return [...items].sort(() => rand() - 0.5).slice(0, n);
}

const bioInput = z.object({
  currentBio: z.string().trim().max(500).nullish(),
  tone: z.string().trim().max(30).nullish(),
  highlights: z.array(z.string().trim().max(60)).max(5).nullish(),
});

const dateInput = z.object({
  matchId: z.string().uuid().nullish(),
  city: z.string().trim().max(80).nullish(),
  budget: z.string().trim().max(30).nullish(),
  vibe: z.string().trim().max(40).nullish(),
});

export const aiResolvers: Resolvers = {
  Mutation: {
    generateBioSuggestions: (_p, { input }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("ai", viewer.id);
        const v = parseInput(bioInput, input);
        const userText = [v.currentBio, ...(v.highlights ?? [])].filter(Boolean).join("\n");
        if (await aiFlagsText(userText)) throw badInput("Let's keep it friendly. Please rephrase your notes.");
        const me = await publicSummary(ctx, viewer.id);
        const ai = await generateSuggestions(
          "Write short dating/social profile bios (max 300 characters each) in the user's voice, first person. Vary the style: playful, warm, confident, intentional.",
          { profile: me, tone: v.tone ?? "warm", highlights: v.highlights ?? [], currentBio: v.currentBio ?? null },
        );
        const top = (me?.interests ?? []).slice(0, 3).map((i) => i.toLowerCase());
        const city = me?.city ?? "my city";
        const fallback = [
          `${top[0] ? `Big on ${top.join(", ")}.` : "Curious about everything."} Always down for good food and better conversation in ${city}.`,
          `Here for real connections, whether that's a new friend, an adventure partner or something more. Ask me about ${top[0] ?? "my latest obsession"}.`,
          `Soft life, good energy, honest conversations. My ideal weekend involves ${top[1] ?? "exploring somewhere new"} and zero rush.`,
          `I believe the best stories start with “let's just go”. Looking for people who laugh easily and show up consistently.`,
        ];
        return result(ai, fallback);
      }),

    generateConversationStarters: (_p, { matchId }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("ai", viewer.id);
        const match = await ctx.db.asUser(viewer.id, (q) =>
          q.one<{ user_a: string; user_b: string; mode: string }>(`select user_a, user_b, mode from public.matches where id = $1 and ended_at is null`, [assertUuid(matchId, "match id")]),
        );
        if (!match) throw notFound("That match");
        const otherId = match.user_a === viewer.id ? match.user_b : match.user_a;
        const [me, them] = await Promise.all([publicSummary(ctx, viewer.id), publicSummary(ctx, otherId)]);
        if (!them) throw notFound("That profile");
        const shared = (me?.interests ?? []).filter((i) => them.interests.includes(i));
        const ai = await generateSuggestions(
          `Write friendly opening messages (max 160 characters) the user could send to a new ${match.mode === "DATING" ? "dating match" : "friend connection"}. Reference specific details from their profile. No pickup lines, no compliments on looks.`,
          { me: { interests: me?.interests ?? [] }, them, sharedInterests: shared },
        );
        const prompt = them.prompts[0];
        const fallback = [
          shared[0] ? `We both love ${shared[0].toLowerCase()}! What got you into it?` : `Hi ${them.name}! What's been the highlight of your week so far?`,
          prompt ? `Your answer to “${prompt.prompt}” made me smile. Tell me more?` : `If you could plan the perfect Saturday in ${them.city ?? "town"}, what would it look like?`,
          them.interests[1] ? `Okay, important question: what's your go-to when it comes to ${them.interests[1].toLowerCase()}?` : "Beach day or rooftop dinner? Choose wisely.",
          "What's something you're excited about right now?",
        ];
        return result(ai, fallback);
      }),

    suggestDateIdeas: (_p, { input }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("ai", viewer.id);
        const v = parseInput(dateInput, input);
        let them = null;
        let mode = "DATING";
        if (v.matchId) {
          const match = await ctx.db.asUser(viewer.id, (q) => q.one<{ user_a: string; user_b: string; mode: string }>(`select user_a, user_b, mode from public.matches where id = $1`, [v.matchId]));
          if (!match) throw notFound("That match");
          mode = match.mode;
          them = await publicSummary(ctx, match.user_a === viewer.id ? match.user_b : match.user_a);
        }
        const me = await publicSummary(ctx, viewer.id);
        const city = v.city ?? me?.city ?? "your city";
        const ai = await generateSuggestions(
          `Suggest ${mode === "DATING" ? "first-date" : "hangout"} ideas in ${city}, using local knowledge of that place. Public, safe places for a first meet-up. One sentence each.`,
          { me: { interests: me?.interests ?? [] }, them: them ? { interests: them.interests } : null, budget: v.budget ?? "moderate", vibe: v.vibe ?? "relaxed" },
        );
        const shared = (me?.interests ?? []).filter((i) => them?.interests.includes(i));
        const ideas = [
          `Grab small chops and mocktails at a busy rooftop spot in ${city} around sunset.`,
          `Visit an art gallery or craft market in ${city}, then share notes over coffee.`,
          `Take a beginner class together: paint & sip, a dance class or a cooking workshop.`,
          `Go on a street-food tasting crawl and rate each stop out of 10.`,
          `Catch a live music night or open mic, then walk somewhere lively nearby.`,
          `Brunch at a popular café, followed by a stroll through a park or along the waterfront.`,
          shared[0] ? `Lean into what you share: find a ${shared[0].toLowerCase()} event or spot in ${city}.` : `Play board games at a café, low pressure and lots of laughs.`,
        ];
        return result(ai, pick(ideas, 4, `${viewer.id}:${city}:${new Date().toISOString().slice(0, 10)}`));
      }),

    explainCompatibility: (_p, { profileId }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("ai", viewer.id);
        const targetId = assertUuid(profileId, "profile id");
        const visible = await ctx.loaders.profile.load(targetId);
        if (!visible || targetId === viewer.id) throw notFound("That profile");
        const profiles = await ctx.db.asService((q) => loadCompatProfiles(q, [viewer.id, targetId]));
        const me = await ctx.loaders.profile.load(viewer.id);
        const mode = me?.dating_enabled && visible.dating_enabled && me.current_mode !== "FRIENDSHIP" ? "DATING" : "FRIENDSHIP";
        const compat = scoreCompatibility(mode, profiles.get(viewer.id)!, profiles.get(targetId)!);
        const them = await publicSummary(ctx, targetId);
        const ai = await generateSuggestions(
          "Explain, warmly and honestly, what these two people have in common and what they might want to talk about. Do not predict chemistry or make guarantees. 3 short points.",
          { reasons: compat.reasons.map((r) => r.label), sharedInterests: compat.sharedInterests.map((i) => i.name), them: { interests: them?.interests ?? [] } },
          3,
        );
        const fallback = compat.reasons.length
          ? compat.reasons.map((r) => `${r.label}.`)
          : ["You have different interests, which can make for great conversations. Ask what they love most about theirs."];
        if (!compat.compatible) fallback.unshift("Heads up: you're looking for different things right now, so talk about it openly.");
        return result(ai, fallback.slice(0, 4));
      }),
  },
};
