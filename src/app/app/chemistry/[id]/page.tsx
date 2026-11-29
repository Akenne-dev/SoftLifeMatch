"use client";

import { ArrowRight, Check, Eye, Heart, Loader2, Lock, MessageCircle, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { TrustBadges } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Avatar, ProfileArt } from "@/components/ui/profile-art";
import { Badge, Card, ConfirmDialog, ErrorNotice, Input, Progress, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { AcceptChemistryMutation, AdvanceChemistryMutation, ChemistrySessionQuery, EndChemistryMutation, RevealProfileMutation, SubmitChemistryAnswerMutation } from "@/graphql/documents/engage";
import { cn } from "@/lib/utils";

const STAGE_TITLE: Record<string, string> = {
  BLIND_INTRO: "Blind introduction",
  QUESTIONS: "Getting to know you",
  THIS_OR_THAT: "This or that",
  VOICE: "Say hello",
  REVEAL: "The reveal",
  CONNECTED: "Connected",
  ENDED: "Ended",
};

export default function ChemistrySessionPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [{ data, fetching, error }, refetch] = useQuery({ query: ChemistrySessionQuery, variables: { id }, requestPolicy: "network-only" });
  const [answerState, submitAnswer] = useMutation(SubmitChemistryAnswerMutation);
  const [advanceState, advance] = useMutation(AdvanceChemistryMutation);
  const [revealState, reveal] = useMutation(RevealProfileMutation);
  const [acceptState, accept] = useMutation(AcceptChemistryMutation);
  const [endState, end] = useMutation(EndChemistryMutation);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [confirmEnd, setConfirmEnd] = useState(false);

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (fetching && !data) return <Skeleton className="h-[60vh]" />;
  const s = data?.chemistrySession;
  if (!s) return <ErrorNotice message="This chemistry session isn't available." />;
  const partnerName = s.partner.revealed ? (s.partner.profile?.displayName ?? s.partner.alias) : s.partner.alias;

  async function run(p: Promise<{ error?: unknown }>) {
    const res = await p;
    if (res.error) toast.error(errorMessage(res.error as never));
  }

  const required = s.prompts.filter((p) => !p.optional);
  const iAnsweredAll = required.every((p) => p.myAnswer);

  return (
    <div className="mx-auto max-w-3xl space-y-6" data-mode="DATING">
      <Card className="overflow-hidden">
        <div className="bg-plum p-6 text-cream">
          <div className="flex items-center justify-between gap-3">
            <Badge tone="lavender">
              Stage {Math.min(s.stageNumber, 5)} of 5 · {STAGE_TITLE[s.stage]}
            </Badge>
            {s.stage !== "ENDED" && s.stage !== "CONNECTED" ? (
              <Button size="sm" variant="ghost" className="text-cream hover:bg-white/10" onClick={() => setConfirmEnd(true)}>
                <X /> End
              </Button>
            ) : null}
          </div>
          <div className="mt-5 flex items-center justify-center gap-5">
            <div className="text-center">
              {s.partner.revealed && s.partner.profile ? (
                <Avatar seed={s.partner.profile.avatarSeed} name={s.partner.profile.displayName} photoUrl={s.partner.profile.photos[0]?.url} size={72} />
              ) : (
                <span className="grid size-[72px] place-items-center rounded-full bg-gradient-to-br from-coral to-rose text-3xl font-black text-plum">?</span>
              )}
              <p className="mt-2 font-display font-bold">{partnerName}</p>
            </div>
            <Heart className="size-6 text-coral" />
            <div className="text-center">
              <span className="grid size-[72px] place-items-center rounded-full bg-gradient-to-br from-lavender to-mint text-lg font-black text-plum">You</span>
              <p className="mt-2 font-display font-bold">You</p>
            </div>
          </div>
          <p className="mt-4 text-center text-sm text-cream/70">
            {s.partner.sharedInterestCount} shared interests · {s.matchingAnswers} matching answers
          </p>
          {s.partner.isDemo ? <p className="mt-2 text-center text-xs text-[#ffe9a8]">Demo persona: their answers are simulated so you can try Chemistry solo.</p> : null}
        </div>
        <Progress value={(Math.min(s.stageNumber, 5) / 5) * 100} className="rounded-none" label="Chemistry progress" />
      </Card>

      {s.stage === "ENDED" ? (
        <Card className="p-6 text-center">
          <p className="font-display text-xl font-bold text-plum">This session has ended</p>
          <p className="mt-1 text-sm text-plum-muted">No hard feelings. Chemistry isn&apos;t always there, and that&apos;s okay.</p>
          <Button asChild className="mt-4">
            <Link href="/app/chemistry">Try again</Link>
          </Button>
        </Card>
      ) : s.stage === "CONNECTED" ? (
        <Card className="p-6 text-center">
          <Sparkles className="mx-auto size-10 text-accent-strong" />
          <p className="mt-3 font-display text-2xl font-extrabold text-plum">Chemistry confirmed!</p>
          <p className="mt-1 text-plum-muted">You both chose to connect. Your chat is open.</p>
          {s.matchId ? (
            <Button asChild variant="accent" className="mt-5">
              <Link href={`/app/matches/${s.matchId}`}>
                <MessageCircle /> Go to your match
              </Link>
            </Button>
          ) : null}
        </Card>
      ) : s.stage === "REVEAL" ? (
        <Card className="space-y-5 p-6">
          <div className="text-center">
            <Eye className="mx-auto size-10 text-accent-strong" />
            <p className="mt-3 font-display text-2xl font-extrabold text-plum">Ready to reveal?</p>
            <p className="mt-1 text-plum-muted">Profiles are shown only if you both choose to reveal. It&apos;s completely okay to say no and end here.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-center text-sm">
            <div className={cn("rounded-2xl p-3", s.iRevealed ? "bg-mint text-mint-deep" : "bg-cream text-plum-muted")}>{s.iRevealed ? "You chose to reveal" : "You haven't revealed"}</div>
            <div className={cn("rounded-2xl p-3", s.partnerRevealed ? "bg-mint text-mint-deep" : "bg-cream text-plum-muted")}>{s.partnerRevealed ? `${s.partner.alias} chose to reveal` : "Waiting for them"}</div>
          </div>
          {!s.iRevealed ? (
            <Button variant="accent" size="lg" className="w-full" disabled={revealState.fetching} onClick={() => run(reveal({ sessionId: s.id }))}>
              {revealState.fetching ? <Loader2 className="animate-spin" /> : <Eye />} Reveal my profile
            </Button>
          ) : null}
          {s.partner.revealed && s.partner.profile ? (
            <div className="rounded-[var(--radius-card)] border border-plum/8 p-4">
              <div className="flex items-center gap-4">
                <ProfileArt seed={s.partner.profile.avatarSeed} name={s.partner.profile.displayName} photoUrl={s.partner.profile.photos[0]?.url} className="size-20 text-xl" />
                <div>
                  <p className="font-display text-xl font-bold text-plum">
                    {s.partner.profile.displayName}
                    {s.partner.profile.age ? `, ${s.partner.profile.age}` : ""}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    <TrustBadges verified={s.partner.profile.isPhotoVerified} demo={s.partner.profile.isDemo} />
                  </div>
                  <Link href={`/app/profile/${s.partner.profile.id}`} className="mt-1 inline-block text-sm font-semibold text-accent-ink hover:underline">
                    View full profile
                  </Link>
                </div>
              </div>
              {s.partner.profile.bio ? <p className="mt-3 text-sm text-plum">{s.partner.profile.bio}</p> : null}
              <div className="mt-4 flex gap-2">
                {s.iAccepted ? (
                  <Badge tone="mint">You accepted · {s.partnerAccepted ? "they accepted too" : "waiting for them"}</Badge>
                ) : (
                  <Button variant="accent" className="flex-1" disabled={acceptState.fetching} onClick={() => run(accept({ sessionId: s.id }))}>
                    {acceptState.fetching ? <Loader2 className="animate-spin" /> : <Heart />} Connect
                  </Button>
                )}
              </div>
            </div>
          ) : null}
        </Card>
      ) : (
        <Card className="space-y-5 p-6">
          {s.prompts.map((p) => (
            <div key={p.key} className="space-y-2">
              <p className="font-display font-bold text-plum">
                {p.prompt} {p.optional ? <span className="text-xs font-normal text-plum-muted">(optional)</span> : null}
              </p>
              {p.myAnswer ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-2xl bg-accent-soft p-3 text-sm text-accent-ink">
                    <p className="text-xs font-bold">You</p>
                    {p.myAnswer}
                  </div>
                  <div className="rounded-2xl bg-cream p-3 text-sm text-plum">
                    <p className="text-xs font-bold">{s.partner.alias}</p>
                    {p.partnerAnswer ?? <span className="italic text-plum-muted">{p.partnerAnswered ? "…" : "Hasn't answered yet"}</span>}
                    {p.partnerAnswer && p.kind === "CHOICE" && p.partnerAnswer === p.myAnswer ? <span className="ml-2 inline-flex items-center gap-1 text-xs font-bold text-success"><Check className="size-3" /> Same!</span> : null}
                  </div>
                </div>
              ) : p.kind === "CHOICE" ? (
                <div className="flex flex-wrap gap-2">
                  {p.options.map((o) => (
                    <Button key={o} variant="outline" disabled={answerState.fetching} onClick={() => run(submitAnswer({ sessionId: s.id, questionKey: p.key, answer: o }))}>
                      {o}
                    </Button>
                  ))}
                </div>
              ) : (
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = drafts[p.key]?.trim();
                    if (v) void run(submitAnswer({ sessionId: s.id, questionKey: p.key, answer: v }));
                  }}
                >
                  <Input maxLength={500} aria-label={p.prompt} value={drafts[p.key] ?? ""} onChange={(e) => setDrafts((d) => ({ ...d, [p.key]: e.target.value }))} placeholder="Keep it anonymous: no names or handles" />
                  <Button type="submit" variant="accent" disabled={answerState.fetching || !drafts[p.key]?.trim()}>
                    Answer
                  </Button>
                </form>
              )}
              {p.partnerAnswered && !p.myAnswer ? (
                <p className="flex items-center gap-1 text-xs text-plum-muted">
                  <Lock className="size-3" /> {s.partner.alias} answered. Answer to see theirs.
                </p>
              ) : null}
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-plum/8 pt-4">
            <p className="text-sm text-plum-muted">{s.iAdvanced ? (s.partnerAdvanced ? "Moving on…" : `Waiting for ${s.partner.alias} to continue`) : s.partnerAdvanced ? `${s.partner.alias} is ready to continue` : "Continue when you're ready"}</p>
            <Button variant="accent" disabled={!iAnsweredAll || s.iAdvanced || advanceState.fetching} onClick={() => run(advance({ sessionId: s.id }))}>
              {advanceState.fetching ? <Loader2 className="animate-spin" /> : <ArrowRight />} {s.iAdvanced ? "Ready" : "Continue"}
            </Button>
          </div>
        </Card>
      )}

      {s.history.length ? (
        <Card className="p-5">
          <p className="font-display font-bold text-plum">Earlier answers</p>
          <ul className="mt-3 space-y-2 text-sm">
            {s.history
              .filter((h) => h.myAnswer)
              .map((h) => (
                <li key={h.key} className="rounded-xl bg-cream p-3">
                  <p className="text-xs font-bold text-plum-muted">{h.prompt}</p>
                  <p className="text-plum">
                    You: {h.myAnswer} · {s.partner.alias}: {h.partnerAnswer ?? "—"}
                  </p>
                </li>
              ))}
          </ul>
        </Card>
      ) : null}

      <ConfirmDialog
        open={confirmEnd}
        onOpenChange={setConfirmEnd}
        title="End this chemistry session?"
        description="The session ends for both of you. They won't see why, and nothing is revealed."
        confirmLabel="End session"
        busy={endState.fetching}
        onConfirm={async () => {
          const res = await end({ sessionId: s.id });
          if (res.error) toast.error(errorMessage(res.error));
          else router.replace("/app/chemistry");
        }}
      />
    </div>
  );
}
