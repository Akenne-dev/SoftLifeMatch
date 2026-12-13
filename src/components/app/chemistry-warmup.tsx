"use client";

import { Check, Zap } from "lucide-react";
import { useMemo } from "react";
import { saveWarmup, useWarmupAnswer, warmupToday } from "@/lib/chemistry";
import { cn, dimOthers } from "@/lib/utils";

/** An optional daily icebreaker for the waiting time. Never part of matching. */
export function ChemistryWarmup() {
  const { day, question } = useMemo(() => warmupToday(), []);
  const answer = useWarmupAnswer(day);
  return (
    <section aria-labelledby="warmup-title" className="rounded-2xl border border-gold/40 bg-gold/15 p-4">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-gold-text">
        <Zap className="size-4" /> Chemistry Warm-up
      </p>
      <h3 id="warmup-title" className="mt-1 font-display text-lg font-extrabold text-ink">
        {question.prompt}
      </h3>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {question.options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={answer === o}
            onClick={() => saveWarmup(day, o)}
            className={cn(
              "flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm font-semibold transition",
              answer === o ? "border-accent-strong bg-accent-strong text-white" : "border-ink/15 bg-surface text-ink hover:border-ink/35",
              dimOthers(Boolean(answer), answer === o),
            )}
          >
            {o}
            {answer === o ? <Check className="size-4 shrink-0" /> : null}
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs text-ink-muted">
        {answer ? question.starter : "An optional warm-up question, not a matching requirement. A fresh one every day."}
      </p>
    </section>
  );
}
