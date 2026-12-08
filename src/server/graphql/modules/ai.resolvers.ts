import { z } from "zod";
import { spotsFor, type DateSpot } from "@/content/dateSpots";
import { INTENTION_INFO, PROFILE_PROMPTS, type Intention } from "@/lib/constants";
import { scoreCompatibility } from "@/server/domain/compatibility";
import { seededRandom } from "@/server/domain/ranking";
import { aiFlagsText, generateSuggestions } from "@/server/services/ai";
import { loadCompatProfiles } from "@/server/services/discovery";
import { requireOnboarded, type GraphQLContext } from "../context";
import { badInput, guard, notFound } from "../errors";
import type { AiSuggestions, ProfileBoostTip, Resolvers, VerifiedIdea } from "../generated/resolvers-types";
import { enforce } from "../rateLimit";
import { assertUuid, parseInput } from "../util";

/**
 * Cupid AI. Suggestions only: the user always edits and sends things
 * themselves. Context sent to the model is limited to public profile details
 * (never email, phone, date of birth, location coordinates or messages).
 * Without an AI key Cupid uses built-in suggestions; `source` says which.
 */

function result(ai: string[] | null, fallback: string[], verified: VerifiedIdea[] = []): AiSuggestions {
  if (ai && ai.length > 0) return { suggestions: ai, source: "AI", notice: null, verified };
  return { suggestions: fallback, source: "TEMPLATE", notice: null, verified };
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

/** A fresh pick each time, so "Regenerate" gives different options. */
function shuffle<T>(items: T[], n: number, seed = `${Date.now()}:${Math.random()}`): T[] {
  const rand = seededRandom(seed);
  return [...items].sort(() => rand() - 0.5).slice(0, n);
}

const lower = (s: string) => s.toLowerCase();
const list = (items: string[]) => (items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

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

const TONES = ["playful", "flirty", "warm", "deep", "funny"] as const;
type Tone = (typeof TONES)[number];

function bioOptions(tone: string, name: string, things: string[], city: string): string[] {
  const t = things.slice(0, 3);
  const loves = t.length ? list(t) : "good food, honest conversations and spontaneous plans";
  const one = t[0] ?? "trying new things";
  const byTone: Record<string, string[]> = {
    warm: [
      `Hi, I'm ${name}: a curious soul who loves ${loves}. Let's see if we click.`,
      `Kind, easy-going and always up for ${one}. I'm here for real connections that feel natural.`,
      `A mix of calm and adventure. I enjoy ${loves}, and people who are intentional about connection.`,
      `${city} based. Happiest around ${loves}. Looking for someone who laughs easily and shows up consistently.`,
    ],
    playful: [
      `Professional snack judge, part-time explorer of ${city}. Ask me about ${one}, but only if you have time.`,
      `Fluent in ${loves}. Looking for a partner in crime for spontaneous plans and terrible puns.`,
      `Two truths and a lie: I love ${one}, I can't say no to dessert, I've never been late. Guess.`,
      `If you like ${loves}, we already have three things to talk about. I'll bring the jokes.`,
    ],
    confident: [
      `I know what I like: ${loves}, honest people and plans that actually happen.`,
      `Driven, grounded and always growing. Into ${loves}. Looking for someone who matches my energy.`,
      `I build, I explore, I laugh loudly. ${one[0]!.toUpperCase()}${one.slice(1)} keeps me balanced. Let's talk.`,
      `Clear about what I want and kind about how I go about it. Big on ${loves}.`,
    ],
    intentional: [
      `Here for something real. I value honesty, consistency and people who enjoy ${loves}.`,
      `Taking it slow and doing it right. I love ${loves}, and conversations that go deeper than small talk.`,
      `Looking for a genuine connection with someone kind and curious. Bonus points if you're into ${one}.`,
      `I show up, I communicate and I make time. If you value the same, we'll get along. Into ${loves}.`,
    ],
    funny: [
      `My love language is sharing ${one} recommendations. Also memes. Mostly memes.`,
      `Looking for someone to argue with about the best jollof in ${city}. Winner buys dinner.`,
      `I'm ${name}. I enjoy ${loves} and pretending I'll wake up early tomorrow.`,
      `Warning: I will talk about ${one} for hours. Proceed with snacks.`,
    ],
  };
  return byTone[tone] ?? byTone.warm!;
}

function starterOptions(tone: Tone, them: { name: string; city: string | null; interests: string[]; prompts: { prompt: string; answer: string }[] }, shared: string[]): string[] {
  const a = shared[0] ? lower(shared[0]) : them.interests[0] ? lower(them.interests[0]) : null;
  const prompt = them.prompts[0];
  const city = them.city ?? "town";
  const byTone: Record<Tone, string[]> = {
    playful: [
      a ? `Okay, important question: what's your go-to when it comes to ${a}?` : "Beach day or rooftop dinner? Choose wisely.",
      "Serious question: jollof or fried rice? 👀",
      `If we were planning a perfect weekend in ${city}, what would be on the list?`,
      prompt ? `Your answer to “${prompt.prompt}” has me curious. Give me the full story?` : "What's the most spontaneous thing you've done this year?",
    ],
    flirty: [
      `Hi ${them.name}, I've been looking for a reason to say hello. Your profile gave me a few. 😊`,
      a ? `You're into ${a}? I might need a personal tour of that world.` : "What does a perfect first date look like to you?",
      "Coffee or a sunset walk: which one gets you to say yes?",
      prompt ? `I liked your answer to “${prompt.prompt}”. Tell me more over a drink sometime?` : "Be honest: are you the planner or the 'let's just go' one?",
    ],
    warm: [
      `Hi ${them.name}! What's been the highlight of your week so far?`,
      a ? `We both love ${a}! What got you into it?` : "What's something you're looking forward to this month?",
      prompt ? `Your answer to “${prompt.prompt}” made me smile. Tell me more?` : "What does a really good day look like for you?",
      "What's something you're excited about right now?",
    ],
    deep: [
      "What's something you've changed your mind about in the last few years?",
      "What does a meaningful friendship or relationship look like to you?",
      a ? `What does ${a} give you that nothing else does?` : "What's a small thing that always makes your day better?",
      "What's a lesson you learned the hard way that you're grateful for now?",
    ],
    funny: [
      "On a scale of 1 to Lagos traffic, how chaotic was your week?",
      "If your life had a theme song this week, what would it be? 🎶",
      a ? `Rate your ${a} skills out of 10. Be honest, I'll know.` : "What's the most unhinged food combination you secretly love?",
      "Quick: three emojis that describe you. Go.",
    ],
  };
  return byTone[tone];
}

const VIBE_KINDS: Record<string, DateSpot["kind"][]> = {
  relaxed: ["Outdoors", "Food & drinks"],
  adventurous: ["Fun", "Outdoors"],
  romantic: ["Outdoors", "Food & drinks", "Culture"],
  creative: ["Culture", "Fun"],
  fun: ["Fun", "Food & drinks"],
};

export const aiResolvers: Resolvers = {
  Query: {
    profileBoost: (_p, _a, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        const [profile, extras, interests, intentions, prompts, photoRow] = await Promise.all([
          ctx.loaders.profile.load(viewer.id),
          ctx.loaders.profileExtras.load(viewer.id),
          ctx.loaders.interests.load(viewer.id),
          ctx.loaders.intentions.load(viewer.id),
          ctx.loaders.prompts.load(viewer.id),
          ctx.db.asUser(viewer.id, (q) => q.one<{ n: number }>(`select count(*)::int as n from public.profile_photos where user_id = auth.uid()`)),
        ]);
        const photos = photoRow?.n ?? 0;
        const bio = (profile?.bio ?? "").trim();
        const answered = new Set(prompts.map((p) => p.prompt_key));
        const unanswered = PROFILE_PROMPTS.filter((p) => !answered.has(p.key));
        const tips: ProfileBoostTip[] = [
          !bio
            ? { key: "bio", area: "Bio", title: "Write a short bio", detail: "Two or three sentences about what you enjoy and what you're looking for. Use Bio ideas above for a starting point.", href: "/app/profile?edit=basics#about", done: false }
            : bio.length < 80
              ? { key: "bio", area: "Bio", title: "Say a little more in your bio", detail: `Your bio is ${bio.length} characters. Add one specific detail, like a favourite weekend plan, so people have something to reply to.`, href: "/app/profile?edit=basics#about", done: false }
              : { key: "bio", area: "Bio", title: "Your bio has room to talk", detail: "Nice. Ending with a question (\"What's your go-to brunch spot?\") makes it even easier for someone to say hi.", href: "/app/profile?edit=basics#about", done: true },
          prompts.length < 2
            ? { key: "prompts", area: "Prompts", title: "Answer at least two prompts", detail: unanswered[0] ? `Try “${unanswered[0].prompt}”. Prompts give people an easy way to start a conversation.` : "Prompts give people an easy way to start a conversation.", href: "/app/profile?edit=prompts#prompts", done: false }
            : { key: "prompts", area: "Prompts", title: unanswered[0] ? "Add a playful prompt" : "Your prompts are complete", detail: unanswered[0] ? `“${unanswered[0].prompt}” is a fun one people love to reply to.` : "You've answered every prompt. Refresh one now and then to keep it current.", href: "/app/profile?edit=prompts#prompts", done: !unanswered[0] },
          photos === 0
            ? { key: "photos", area: "Photos", title: "Add a clear photo of your face", detail: "Good light, no sunglasses, just you. Profiles with a clear photo get far more replies.", href: "/app/profile?edit=photos#photos", done: false }
            : photos < 3
              ? { key: "photos", area: "Photos", title: "Add a few more photos", detail: `You have ${photos}. Aim for three or more: a clear face photo, one doing something you love, and one full-length.`, href: "/app/profile?edit=photos#photos", done: false }
              : { key: "photos", area: "Photos", title: "Lead with your best photo", detail: "Put your clearest, brightest face photo first. Group photos work better later in the set.", href: "/app/profile?edit=photos#photos", done: true },
          intentions.length
            ? { key: "intention", area: "Intentions", title: "Make your intention clear", detail: `You're looking for ${INTENTION_INFO[intentions[0]!.intention as Intention]?.label.toLowerCase() ?? "something specific"}. Mention it in your bio too, so the right people feel welcome.`, href: "/app/profile?edit=preferences#intentions", done: true }
            : { key: "intention", area: "Intentions", title: "Share what you're looking for", detail: "Saying it up front (friendship, dating, something serious) saves everyone time.", href: "/app/profile?edit=preferences#intentions", done: false },
          interests.length < 3
            ? { key: "interests", area: "Missing info", title: "Pick at least three interests", detail: "Interests power shared-interest matches and give people easy openers.", href: "/app/profile?edit=interests#interests", done: false }
            : !profile?.city || !profile.communication_style
              ? { key: "details", area: "Missing info", title: !profile?.city ? "Add your city" : "Share how you like to keep in touch", detail: "Small details help people picture spending time with you.", href: profile?.city ? "/app/profile?edit=preferences#preferences" : "/app/profile?edit=basics#about", done: false }
              : { key: "details", area: "Missing info", title: "Your key details are filled in", detail: "Interests, city and how you like to talk are all there.", href: "/app/profile?edit=interests#interests", done: true },
          extras.voice
            ? { key: "voice", area: "Voice", title: "Your voice intro is live", detail: "People can hear you say hello before they message.", href: "/app/profile?edit=photos#voice", done: true }
            : { key: "voice", area: "Voice", title: "Record a 10-second hello", detail: "A short voice intro feels warmer than text and helps people feel they know you.", href: "/app/profile?edit=photos#voice", done: false },
          profile?.is_photo_verified
            ? { key: "verify", area: "Trust", title: "You're verified", detail: "Your blue tick shows people your photos are really you.", href: "/app/settings#verification", done: true }
            : { key: "verify", area: "Trust", title: "Get verified", detail: "One selfie earns a blue tick, so people know your photos are really you.", href: "/app/settings#verification", done: false },
        ];
        // Things still to do first.
        return [...tips.filter((t) => !t.done), ...tips.filter((t) => t.done)];
      }),
  },

  Mutation: {
    generateBioSuggestions: (_p, { input }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("ai", viewer.id);
        const v = parseInput(bioInput, input);
        const userText = [v.currentBio, ...(v.highlights ?? [])].filter(Boolean).join("\n");
        if (await aiFlagsText(userText)) throw badInput("Let's keep it friendly. Please rephrase your notes.");
        const me = await publicSummary(ctx, viewer.id);
        const tone = (v.tone ?? "warm").toLowerCase();
        const ai = await generateSuggestions(
          `Write three short dating/social profile bios (max 300 characters each) in the user's voice, first person, in a ${tone} tone. Each one different.`,
          { profile: me, tone, highlights: v.highlights ?? [], currentBio: v.currentBio ?? null },
          3,
        );
        const things = [...(v.highlights ?? []), ...(me?.interests ?? []).map(lower)].filter(Boolean);
        const fallback = shuffle(bioOptions(tone, me?.name ?? "me", [...new Set(things)], me?.city ?? "my city"), 3);
        return result(ai, fallback);
      }),

    generateConversationStarters: (_p, { matchId, tone }, ctx) =>
      guard(async () => {
        const viewer = requireOnboarded(ctx);
        enforce("ai", viewer.id);
        const match = await ctx.db.asUser(viewer.id, (q) =>
          q.one<{ user_a: string; user_b: string; mode: string }>(`select user_a, user_b, mode from public.matches where id = $1 and ended_at is null`, [assertUuid(matchId, "match id")]),
        );
        if (!match) throw notFound("That match");
        let chosen = (TONES as readonly string[]).includes(lower(tone ?? "")) ? (lower(tone!) as Tone) : "warm";
        // Flirting is only for dating connections.
        if (chosen === "flirty" && match.mode !== "DATING") chosen = "playful";
        const otherId = match.user_a === viewer.id ? match.user_b : match.user_a;
        const [me, them] = await Promise.all([publicSummary(ctx, viewer.id), publicSummary(ctx, otherId)]);
        if (!them) throw notFound("That profile");
        const shared = (me?.interests ?? []).filter((i) => them.interests.includes(i));
        const ai = await generateSuggestions(
          `Write friendly opening messages (max 160 characters) in a ${chosen} tone that the user could send to a ${match.mode === "DATING" ? "dating match" : "friend connection"}. Reference specific details from their profile. No pickup lines, no comments on looks.`,
          { me: { interests: me?.interests ?? [] }, them, sharedInterests: shared, tone: chosen },
          3,
        );
        return result(ai, shuffle(starterOptions(chosen, them, shared), 3));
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
        const city = v.city || me?.city || null;
        const vibe = lower(v.vibe ?? "relaxed");
        const budget = lower(v.budget ?? "moderate");

        // Real, checked places and upcoming public events: these are the only named venues Cupid offers.
        const kinds = VIBE_KINDS[vibe] ?? VIBE_KINDS.relaxed!;
        const places = city ? spotsFor(city).filter((s) => s.area !== "Anywhere" && s.area !== "Online") : [];
        const fitting = [...places.filter((s) => kinds.includes(s.kind)), ...places.filter((s) => !kinds.includes(s.kind))].slice(0, 3);
        const events = city
          ? await ctx.db.asService((q) =>
              q.query<{ title: string; venue_name: string | null; starts_at: Date; event_url: string | null; ticket_url: string | null; is_free: boolean | null }>(
                `select title, venue_name, starts_at, event_url, ticket_url, is_free from public.external_events
                  where lower(city) = lower($1) and not hidden and status = 'SCHEDULED'
                    and starts_at > now() and starts_at < now() + interval '21 days'
                    and ($2::boolean is false or is_free is true)
                  order by starts_at limit 3`,
                [city, budget === "low"],
              ),
            )
          : [];
        const verified: VerifiedIdea[] = [
          ...events.map((e) => ({
            kind: "EVENT" as const,
            title: e.title,
            detail: `${new Date(e.starts_at).toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Lagos" })}${e.venue_name ? ` · ${e.venue_name}` : ""}${e.is_free ? " · Free entry" : ""}`,
            link: e.event_url ?? e.ticket_url,
          })),
          ...fitting.map((s) => ({ kind: "PLACE" as const, title: s.name, detail: `${s.area} · ${s.note}`, link: null })),
        ];

        const who = mode === "DATING" ? "date" : "friendship hangout";
        const ai = await generateSuggestions(
          `Suggest ${who} ideas${city ? ` in ${city}, Nigeria` : ""} with a ${vibe} vibe and a ${budget} budget. Public, safe places for meeting up. One sentence each. Do not name specific venues or businesses unless they appear in "knownPlaces" or "knownEvents".`,
          { me: { interests: me?.interests ?? [] }, them: them ? { interests: them.interests } : null, knownPlaces: fitting.map((s) => s.name), knownEvents: events.map((e) => e.title) },
          3,
        );
        const where = city ?? "your city";
        const shared = (me?.interests ?? []).filter((i) => them?.interests.includes(i));
        const generic: Record<string, string[]> = {
          relaxed: [`Brunch at a popular café in ${where}, then a slow walk somewhere green.`, "Board games at a café: low pressure and lots of laughs.", "A picnic in a public park with small chops and a playlist."],
          adventurous: ["Try a beginner class together: dance, paint & sip or a cooking workshop.", `A street-food tasting crawl in ${where}, rating each stop out of 10.`, "Go-karting or bowling, then a drink to argue about who won."],
          romantic: [`Sunset drinks at a busy rooftop spot in ${where}.`, "Dinner somewhere with live music, then dessert to share.", "An evening walk along the water, then ice cream."],
          creative: [`Visit an art gallery or craft market in ${where}, then swap notes over coffee.`, "A paint & sip session, and you each keep the other's painting.", "An open mic or poetry night: cheer each other on."],
          fun: ["A comedy show or open mic, then street food after.", "An arcade or games lounge: loser buys the suya.", "Karaoke with friends: bring your best Afrobeats track."],
        };
        const cheap = budget === "low" ? ["Keep it free: a park walk, a free exhibition or a sunset by the water.", "Cook a meal together at a shared space or picnic: cheap and memorable."] : [];
        const ideas = [...cheap, ...(generic[vibe] ?? generic.relaxed!), shared[0] ? `Lean into what you share: find a ${lower(shared[0])} event or spot in ${where}.` : null].filter((x): x is string => Boolean(x));
        return result(ai, shuffle(ideas, 3), verified);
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
