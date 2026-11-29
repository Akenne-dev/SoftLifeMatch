"use client";

import { Flame, Sparkles } from "lucide-react";
import Link from "next/link";
import { useQuery } from "urql";
import { PageHeader } from "@/components/app/common";
import { VibeQuestionCard } from "@/components/app/vibe-widget";
import { Card, ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { VibeCheckQuery } from "@/graphql/documents/engage";

const STREAK_LABEL: Record<string, string> = { VIBE_CHECK: "Vibe Check", ACTIVITY: "Activities", CHEMISTRY: "Chemistry", WEEKLY_CHALLENGE: "Weekly challenges", FRIENDSHIP: "Friendship" };

export default function VibeCheckPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: VibeCheckQuery });
  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (fetching && !data) return <Skeleton className="h-96" />;
  if (!data) return null;
  const v = data.dailyVibeCheck;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader eyebrow="Vibe Check" title="Today's Vibe Check" description="Three quick questions a day. Your answers can spark conversations, and you control who sees them in privacy settings." />
      <div className="space-y-3">
        {v.questions.map((q) => (
          <VibeQuestionCard key={q.id} q={q} onAnswered={() => refetch({ requestPolicy: "network-only" })} />
        ))}
      </div>
      {v.completed ? (
        <p className="flex items-center gap-2 font-semibold text-success">
          <Sparkles className="size-4" /> You&apos;re done for today. Fresh questions tomorrow!
        </p>
      ) : null}

      <Card className="p-5">
        <p className="font-display font-bold text-plum">Your streaks</p>
        {data.myStreaks.length ? (
          <div className="mt-3 grid grid-cols-2 gap-3">
            {data.myStreaks.map((s) => (
              <div key={s.kind} className="rounded-2xl bg-cream p-3">
                <p className="text-xs font-bold text-plum-muted">{STREAK_LABEL[s.kind] ?? s.kind}</p>
                <p className="mt-1 flex items-center gap-1 font-display text-xl font-extrabold text-plum">
                  <Flame className={s.activeToday ? "size-5 text-[#d9630b]" : "size-5 text-plum/30"} /> {s.currentCount}
                </p>
                <p className="text-xs text-plum-muted">Best: {s.longestCount}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-plum-muted">
            Streaks are switched off. Turn them on in{" "}
            <Link href="/app/settings" className="font-semibold text-accent-ink underline">
              settings
            </Link>
            .
          </p>
        )}
        <p className="mt-4 rounded-2xl bg-mint p-3 text-xs text-mint-deep">
          Streaks are optional and guilt-free: missing a day just starts a fresh count. They never affect your matches or who can see you. Small rewards at 3, 7, 14 and 30 days.
        </p>
      </Card>
    </div>
  );
}
