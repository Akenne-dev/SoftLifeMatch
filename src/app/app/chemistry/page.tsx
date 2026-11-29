"use client";

import { Eye, Heart, Loader2, Lock, Sparkles, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { PageHeader } from "@/components/app/common";
import { useShell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ChemistryQuery, LeaveChemistryQueueMutation, StartChemistryMutation } from "@/graphql/documents/engage";

const STEPS = [
  { icon: Lock, title: "Blind introduction", body: "Meet a compatible person anonymously: no names, no photos." },
  { icon: Sparkles, title: "Questions & this-or-that", body: "Answer the same prompts. You only see their answer after you've answered." },
  { icon: Eye, title: "Reveal, only if you both want", body: "Profiles stay hidden until you each choose to reveal. No forced reveals." },
  { icon: Heart, title: "Connect", body: "If you both accept, it becomes a dating match and your chat opens." },
];

export default function ChemistryPage() {
  const router = useRouter();
  const { viewer } = useShell();
  const [{ data, fetching, error }, refetch] = useQuery({ query: ChemistryQuery });
  const [startState, start] = useMutation(StartChemistryMutation);
  const [, leave] = useMutation(LeaveChemistryQueueMutation);

  async function begin() {
    const res = await start({});
    if (res.error) return toast.error(errorMessage(res.error));
    const r = res.data!.startChemistrySession;
    toast(r.message);
    if (r.session) router.push(`/app/chemistry/${r.session.id}`);
    else refetch({ requestPolicy: "network-only" });
  }

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  const active = (data?.chemistrySessions ?? []).filter((s) => s.stage !== "CONNECTED");
  const connected = (data?.chemistrySessions ?? []).filter((s) => s.stage === "CONNECTED");

  return (
    <div data-mode="DATING">
      <PageHeader eyebrow="Chemistry Mode" title="A blind introduction, at your pace" description="Consent at every step: each stage moves forward only when you both choose to continue." />
      {!viewer.profile?.datingEnabled ? (
        <EmptyState icon={<Users />} title="Chemistry Mode is part of dating" body="Switch on dating mode to be introduced to compatible people." action={<Button asChild variant="accent"><Link href="/app/settings#preferences">Dating settings</Link></Button>} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="space-y-4">
            {fetching && !data ? (
              <Skeleton className="h-48" />
            ) : active.length ? (
              active.map((s) => (
                <Link key={s.id} href={`/app/chemistry/${s.id}`} className="block rounded-[var(--radius-card)] bg-plum p-6 text-cream shadow-lift transition hover:brightness-110">
                  <p className="text-xs font-bold uppercase tracking-wider text-lavender">Stage {s.stageNumber} of 5</p>
                  <p className="mt-2 font-display text-2xl font-extrabold">{s.partner.revealed ? `You & ${s.partner.profile?.displayName}` : `You & ${s.partner.alias}`}</p>
                  <p className="mt-1 text-sm text-cream/70">
                    {s.partner.sharedInterestCount} shared interests · {s.matchingAnswers} matching answers
                    {s.partner.isDemo ? " · demo persona" : ""}
                  </p>
                  <p className="mt-4 text-sm font-semibold text-coral">Continue →</p>
                </Link>
              ))
            ) : data?.chemistryQueued ? (
              <Card className="p-6 text-center">
                <Loader2 className="mx-auto size-8 animate-spin text-accent-strong" />
                <p className="mt-3 font-display text-xl font-bold text-plum">You&apos;re in the queue</p>
                <p className="mt-1 text-sm text-plum-muted">We&apos;ll introduce you as soon as someone compatible is ready, and notify you.</p>
                <div className="mt-4 flex justify-center gap-2">
                  <Button variant="accent" onClick={begin} disabled={startState.fetching}>
                    Check again
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={async () => {
                      await leave({});
                      refetch({ requestPolicy: "network-only" });
                    }}
                  >
                    Leave queue
                  </Button>
                </div>
              </Card>
            ) : (
              <Card className="bg-accent-gradient p-8 text-center">
                <Sparkles className="mx-auto size-10 text-plum" />
                <p className="mt-3 font-display text-2xl font-extrabold text-plum">Ready for a little chemistry?</p>
                <p className="mx-auto mt-2 max-w-sm text-plum/80">We&apos;ll pair you with someone whose intentions are compatible with yours.</p>
                <Button size="lg" className="mt-5" onClick={begin} disabled={startState.fetching}>
                  {startState.fetching ? <Loader2 className="animate-spin" /> : <Sparkles />} Start Chemistry
                </Button>
              </Card>
            )}
            {connected.length ? (
              <Card className="p-5">
                <p className="font-display font-bold text-plum">Past chemistry that clicked</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {connected.map((s) => (
                    <li key={s.id}>
                      {s.matchId ? (
                        <Link href={`/app/matches/${s.matchId}`} className="text-accent-ink hover:underline">
                          {s.partner.profile?.displayName ?? s.partner.alias}: view match
                        </Link>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}
          </div>
          <Card className="p-6">
            <p className="font-display text-lg font-bold text-plum">How it works</p>
            <ol className="mt-4 space-y-4">
              {STEPS.map(({ icon: I, title, body }, i) => (
                <li key={title} className="flex gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">
                    <I className="size-5" />
                  </span>
                  <span>
                    <span className="block font-semibold text-plum">
                      {i + 1}. {title}
                    </span>
                    <span className="block text-sm text-plum-muted">{body}</span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="mt-5 rounded-2xl bg-cream p-3 text-xs text-plum-muted">Either of you can end a session at any time, no explanation needed. Contact details and handles aren&apos;t allowed before you both reveal.</p>
          </Card>
        </div>
      )}
    </div>
  );
}
