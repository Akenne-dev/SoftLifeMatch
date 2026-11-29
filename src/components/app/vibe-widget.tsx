"use client";

import { Check, Flame } from "lucide-react";
import { toast } from "sonner";
import { useMutation } from "urql";
import { errorMessage } from "@/graphql/client";
import { AnswerVibeCheckMutation } from "@/graphql/documents/engage";
import type { VibeChoice } from "@/graphql/generated/graphql";
import { cn } from "@/lib/utils";

interface Question {
  id: string;
  prompt: string;
  optionA: string;
  optionB: string;
  myChoice?: VibeChoice | null;
  stats?: { percentA: number; percentB: number; totalAnswers: number } | null;
}

export function VibeQuestionCard({ q, onAnswered }: { q: Question; onAnswered?: () => void }) {
  const [state, answer] = useMutation(AnswerVibeCheckMutation);
  async function pick(choice: VibeChoice) {
    const res = await answer({ questionId: q.id, choice });
    if (res.error) toast.error(errorMessage(res.error));
    else {
      if (res.data?.answerVibeCheck.reward) toast.success(res.data.answerVibeCheck.reward);
      onAnswered?.();
    }
  }
  const answered = Boolean(q.myChoice);
  return (
    <div className="rounded-2xl border border-ink/8 theme-ivory p-4">
      <p className="font-display font-bold text-ink">{q.prompt}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {(["A", "B"] as const).map((c) => {
          const label = c === "A" ? q.optionA : q.optionB;
          const pct = c === "A" ? q.stats?.percentA : q.stats?.percentB;
          const mine = q.myChoice === c;
          return (
            <button
              key={c}
              type="button"
              disabled={state.fetching}
              aria-pressed={mine}
              onClick={() => pick(c)}
              className={cn(
                "relative overflow-hidden rounded-xl border px-3 py-2.5 text-sm font-semibold transition",
                mine ? "border-accent-strong text-accent-ink" : "border-ink/12 text-ink hover:border-ink/30",
              )}
            >
              {answered && pct !== undefined ? <span className="absolute inset-y-0 left-0 bg-accent-soft transition-all" style={{ width: `${pct}%` }} aria-hidden /> : null}
              <span className="relative flex items-center justify-center gap-1.5">
                {mine ? <Check className="size-4" /> : null}
                {label}
                {answered && pct !== undefined ? <span className="text-xs font-bold opacity-70">{pct}%</span> : null}
              </span>
            </button>
          );
        })}
      </div>
      {answered && q.stats ? <p className="mt-2 text-xs text-ink-muted">{q.stats.totalAnswers} {q.stats.totalAnswers === 1 ? "answer" : "answers"} so far</p> : null}
    </div>
  );
}

export function StreakPill({ count, active }: { count: number; active: boolean }) {
  if (!count) return null;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold", active ? "bg-notice text-notice-ink" : "bg-ink/6 text-ink-muted")}>
      <Flame className="size-3.5" /> {count}-day streak
    </span>
  );
}
