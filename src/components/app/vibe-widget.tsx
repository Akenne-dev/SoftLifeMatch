"use client";

import { Check, Flame } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation } from "urql";
import { errorMessage } from "@/graphql/client";
import { AnswerVibeCheckMutation } from "@/graphql/documents/engage";
import type { VibeChoice } from "@/graphql/generated/graphql";
import { cn, dimOthers } from "@/lib/utils";

interface Question {
  id: string;
  prompt: string;
  optionA: string;
  optionB: string;
  myChoice?: VibeChoice | null;
  stats?: { percentA: number; percentB: number; totalAnswers: number } | null;
}

export function VibeQuestionCard({ q, onAnswered, onPicked, stacked = false }: { q: Question; onAnswered?: () => void; onPicked?: () => void; stacked?: boolean }) {
  const [state, answer] = useMutation(AnswerVibeCheckMutation);
  const [changing, setChanging] = useState(false);
  // Show the answer the instant it's tapped. The server catches up in the background.
  const [local, setLocal] = useState<VibeChoice | null>(null);
  async function pick(choice: VibeChoice) {
    const first = !local && !q.myChoice;
    setLocal(choice);
    setChanging(false);
    if (first) onPicked?.();
    const res = await answer({ questionId: q.id, choice });
    if (res.error) {
      setLocal(null);
      toast.error(errorMessage(res.error));
    } else {
      if (res.data?.answerVibeCheck.reward) toast.success(res.data.answerVibeCheck.reward);
      onAnswered?.();
    }
  }
  const myChoice = local ?? q.myChoice;
  const answered = Boolean(myChoice);
  const settled = !local || local === q.myChoice;

  // Once answered it folds down to the question, your answer and how many agree.
  if (answered && !changing) {
    const pct = settled ? (myChoice === "A" ? q.stats?.percentA : q.stats?.percentB) : undefined;
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-ink/8 theme-ivory px-4 py-2.5">
        <div className="min-w-0">
          <p className="text-xs text-ink-muted">{q.prompt}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm font-semibold text-ink">
            <Check className="size-4 text-accent-ink" /> {myChoice === "A" ? q.optionA : q.optionB}
            {pct !== undefined ? <span className="text-xs font-normal text-ink-muted">· {pct}% chose this</span> : null}
          </p>
        </div>
        <button type="button" onClick={() => setChanging(true)} className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-accent-ink hover:underline" aria-label={`Change your answer to “${q.prompt}”`}>
          Change
        </button>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-ink/8 theme-ivory p-4">
      <p className="font-display font-bold text-ink">{q.prompt}</p>
      <div className={cn("mt-3 grid gap-2", stacked ? "grid-cols-2 md:grid-cols-1" : "grid-cols-2")}>
        {(["A", "B"] as const).map((c) => {
          const label = c === "A" ? q.optionA : q.optionB;
          const pct = settled ? (c === "A" ? q.stats?.percentA : q.stats?.percentB) : undefined;
          const mine = myChoice === c;
          return (
            <button
              key={c}
              type="button"
              disabled={state.fetching && !changing && !answered}
              aria-pressed={mine}
              onClick={() => pick(c)}
              className={cn(
                "relative overflow-hidden rounded-xl border px-3 py-2.5 text-sm font-semibold transition",
                mine ? "border-accent-strong text-accent-ink" : "border-ink/12 text-ink hover:border-ink/30",
                dimOthers(Boolean(myChoice), mine),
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
