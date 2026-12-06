"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useMutation } from "urql";
import { errorMessage } from "@/graphql/client";
import { SetMoodMutation } from "@/graphql/documents/extras";
import { cn } from "@/lib/utils";

export const MOODS = ["😎 Chilling", "🎉 Owambe mood", "🔥 Feeling bold", "😴 Low-key", "💬 Wanna talk", "🍗 Hungry", "🏃 Active", "💞 Feeling romantic"];

/** A small status for today that shows on your card for 24 hours. */
export function MoodPicker({ current }: { current?: string | null }) {
  const [, setMood] = useMutation(SetMoodMutation);
  const [mood, setLocal] = useState<string | null>(current ?? null);

  async function pick(next: string | null) {
    setLocal(next);
    const res = await setMood({ mood: next });
    if (res.error) {
      setLocal(current ?? null);
      toast.error(errorMessage(res.error));
    }
  }

  return (
    <div>
      <p className="text-sm font-semibold text-ink">Your mood today</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {MOODS.map((m) => (
          <button key={m} type="button" aria-pressed={mood === m} onClick={() => pick(mood === m ? null : m)} className={cn("rounded-full border px-3 py-1 text-sm font-semibold transition", mood === m ? "border-accent-strong bg-accent-soft text-ink" : "border-ink/15 text-ink-muted hover:text-ink")}>
            {m.split(" ").slice(1).join(" ")}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-xs text-ink-muted">Shows on your card for 24 hours.</p>
    </div>
  );
}
