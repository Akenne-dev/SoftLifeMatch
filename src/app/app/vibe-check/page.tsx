"use client";

import { Check, Flame, PawPrint, Sparkles, Users, Zap, Coffee, Music, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { AnswerVibeCheckMutation, VibeCheckQuery } from "@/graphql/documents/engage";
import type { VibeCheckQuery as VibeData, VibeChoice } from "@/graphql/generated/graphql";
import { cn, dimOthers } from "@/lib/utils";

const STREAK_LABEL: Record<string, string> = { VIBE_CHECK: "Vibe Check", ACTIVITY: "Activities", CHEMISTRY: "Chemistry", WEEKLY_CHALLENGE: "Weekly challenges", FRIENDSHIP: "Friendship" };
const ICONS: LucideIcon[] = [Users, PawPrint, Sparkles, Coffee, Music, Zap];

type Question = VibeData["dailyVibeCheck"]["questions"][number];

function SparkRays({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 40" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
      <path d="M6 4 L10 14" />
      <path d="M16 20 L27 16" />
      <path d="M14 30 L24 34" />
    </svg>
  );
}

/** One question with both answers always visible; the chosen one is filled. */
function Question({ q, icon: QIcon, onAnswered }: { q: Question; icon: LucideIcon; onAnswered: () => void }) {
  const [state, answer] = useMutation(AnswerVibeCheckMutation);
  // Show the choice the instant it's tapped; the server catches up in the background.
  const [local, setLocal] = useState<VibeChoice | null>(null);
  const mine = local ?? q.myChoice;

  async function pick(choice: VibeChoice) {
    if (mine === choice) return;
    setLocal(choice);
    const res = await answer({ questionId: q.id, choice });
    if (res.error) {
      setLocal(null);
      toast.error(errorMessage(res.error));
    } else {
      if (res.data?.answerVibeCheck.reward) toast.success(res.data.answerVibeCheck.reward);
      onAnswered();
    }
  }

  return (
    <section aria-label={q.prompt} className="flex gap-3 rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft sm:gap-4 sm:p-5">
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-soft/70 text-accent-ink sm:size-12">
        <QIcon className="size-6" strokeWidth={1.8} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display font-bold text-ink sm:text-lg">{q.prompt}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:gap-3">
          {(["A", "B"] as const).map((c) => {
            const chosen = mine === c;
            // The share who agree appears once the server has the answer (the stats then include it).
            const settled = !local || local === q.myChoice;
            const pct = mine && q.stats && settled ? (c === "A" ? q.stats.percentA : q.stats.percentB) : null;
            return (
              <button
                key={c}
                type="button"
                aria-pressed={chosen}
                disabled={state.fetching}
                onClick={() => void pick(c)}
                className={cn(
                  "flex h-11 items-center justify-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition sm:h-12",
                  chosen ? "border-accent-strong bg-accent-strong text-white shadow-soft" : "border-ink/12 bg-surface/80 text-ink hover:border-accent-strong/40",
                  dimOthers(Boolean(mine), chosen),
                )}
              >
                {chosen ? <Check aria-hidden className="size-4" strokeWidth={3} /> : null}
                {c === "A" ? q.optionA : q.optionB}
                {pct !== null ? <span className={cn("text-xs font-bold", chosen ? "text-white/75" : "text-ink-muted")}>{pct}%</span> : null}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default function VibeCheckPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: VibeCheckQuery });
  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (fetching && !data) return <Skeleton className="h-96" />;
  if (!data) return null;
  const v = data.dailyVibeCheck;
  const reload = () => refetch({ requestPolicy: "network-only" });

  return (
    <div className="space-y-5">
      <header>
        <p className="page-eyebrow">Vibe Check</p>
        <h1 className="page-title mt-1">
          Today&apos;s Vibe Check
          <SparkRays className="ml-1 inline-block h-5 w-4 -translate-y-2 text-[#E9A93F] sm:h-6 sm:w-5 sm:-translate-y-3" />
        </h1>
        <p className="page-lede mt-1.5 max-w-2xl">Three quick questions a day. Your answers can spark conversations, and you control who sees them in privacy settings.</p>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.45fr_1fr] lg:items-start">
        <div className="space-y-3">
          {v.questions.map((q, i) => (
            <Question key={q.id} q={q} icon={ICONS[i % ICONS.length]!} onAnswered={reload} />
          ))}
          {v.completed ? (
            <p className="flex items-center gap-2 rounded-2xl bg-success/10 px-4 py-3 text-sm font-semibold text-success">
              <Sparkles className="size-4" /> You&apos;re done for today. Fresh questions tomorrow!
            </p>
          ) : null}
        </div>

        <section aria-labelledby="streaks-title" className="rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft sm:p-5">
          <h2 id="streaks-title" className="section-title flex items-center gap-2">
            <Flame aria-hidden className="size-6 text-[#E9A93F]" /> Your streaks
          </h2>
          {data.myStreaks.length ? (
            <ul className="mt-3 grid grid-cols-2 gap-2.5">
              {data.myStreaks.map((s) => (
                <li key={s.kind} className="rounded-2xl border border-ink/8 bg-surface/70 p-3">
                  <p className="text-xs font-semibold text-ink-muted sm:text-sm">{STREAK_LABEL[s.kind] ?? s.kind}</p>
                  <p className="mt-1 flex items-center gap-1.5 font-display text-2xl font-extrabold text-ink">
                    <Flame aria-hidden className={cn("size-5", s.activeToday ? "text-[#E9A93F]" : "text-ink/30")} /> {s.currentCount}
                  </p>
                  <p className="text-xs text-ink-muted">Best: {s.longestCount}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-ink-muted">
              Streaks are switched off. Turn them on in{" "}
              <Link href="/app/settings#privacy" className="font-semibold text-accent-ink underline">
                settings
              </Link>
              .
            </p>
          )}
          <p className="mt-3 flex items-start gap-2.5 rounded-2xl bg-mint/60 p-3 text-xs text-mint-deep sm:text-sm">
            <span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-success text-white">
              <Check className="size-3.5" strokeWidth={3} />
            </span>
            Streaks are optional and guilt-free: missing a day just starts a fresh count. They never affect your matches or who can see you.
          </p>
        </section>
      </div>
    </div>
  );
}
