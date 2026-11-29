import "server-only";
import { env } from "@/server/env";
import { reportError } from "./observability";

/**
 * Cupid AI: optional, server-side only (the OpenAI key never reaches the
 * browser). It writes suggestions for the user to edit and send themselves;
 * it never sends messages or acts on anyone's behalf. Without OPENAI_API_KEY
 * the resolvers return clearly labelled built-in suggestions instead.
 */

const SYSTEM_PROMPT = `You are Cupid, the friendly assistant inside SoftLifeMatch, a social app for friendship, activities and dating for adults (18+). Most members are in Nigeria, but people join from anywhere.
Rules:
- Write suggestions the user will review and send themselves. Never claim to be the user, never write as if you have met anyone.
- Be warm, inclusive, playful and respectful. No sexual content, no pressure, no manipulation, no pickup-artist tactics.
- Never make claims about guaranteed compatibility or psychological diagnoses.
- Keep safety in mind: suggest public places for first meetings.
- Respond ONLY with JSON: {"suggestions": ["...", "..."]}`;

export interface AiResult {
  suggestions: string[];
  source: "AI" | "TEMPLATE";
}

async function client() {
  const { default: OpenAI } = await import("openai");
  return new OpenAI({ apiKey: env().OPENAI_API_KEY });
}

/** True if OpenAI's moderation endpoint flags the text (fails open to `false` on errors). */
export async function aiFlagsText(text: string): Promise<boolean> {
  if (!env().aiConfigured || text.trim().length === 0) return false;
  try {
    const res = await (await client()).moderations.create({ model: "omni-moderation-latest", input: text });
    return res.results.some((r) => r.flagged);
  } catch (error) {
    reportError(error, { area: "ai-moderation" });
    return false;
  }
}

export async function generateSuggestions(task: string, context: Record<string, unknown>, count = 4): Promise<string[] | null> {
  const e = env();
  if (!e.aiConfigured) return null;
  try {
    const res = await (await client()).chat.completions.create({
      model: e.OPENAI_MODEL,
      temperature: 0.8,
      max_completion_tokens: 600,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: `${task}\nReturn exactly ${count} suggestions.\nContext (JSON): ${JSON.stringify(context).slice(0, 4000)}` },
      ],
    });
    const content = res.choices[0]?.message?.content ?? "";
    const parsed = JSON.parse(content) as { suggestions?: unknown };
    if (!Array.isArray(parsed.suggestions)) return null;
    return parsed.suggestions
      .filter((s): s is string => typeof s === "string")
      .map((s) => s.trim().slice(0, 500))
      .filter(Boolean)
      .slice(0, count);
  } catch (error) {
    reportError(error, { area: "ai" });
    return null;
  }
}
