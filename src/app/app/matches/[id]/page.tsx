"use client";

import { Bot, CalendarHeart, Check, Copy, EyeOff, Gift, HeartCrack, Loader2, MessageCircle, Pause, Play, ShieldCheck, Sparkles, Trophy } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { IntentionBadges, SectionTitle, TrustBadges } from "@/components/app/common";
import { GiftPicker } from "@/components/app/gift-picker";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/profile-art";
import { Badge, Card, ConfirmDialog, Dialog, DialogContent, EmptyState, ErrorNotice, Field, Input, NativeSelect, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import {
  CompleteChallengeMutation,
  ConfirmMilestoneMutation,
  MatchDetailQuery,
  RespondToRelationshipStatusMutation,
  SetAnniversaryMutation,
  StartChallengeMutation,
  UnmatchMutation,
  UpdateConnectionProgressMutation,
  UpdateRelationshipStatusMutation,
} from "@/graphql/documents/connect";
import { ConversationStartersMutation, DateIdeasMutation } from "@/graphql/documents/engage";
import type { ChallengeRunFieldsFragment, MutualMilestoneKey, RelationshipStatus } from "@/graphql/generated/graphql";
import { RELATIONSHIP_STATUS_LABEL } from "@/lib/constants";
import { cn } from "@/lib/utils";

function ChallengeForm({ run, onDone }: { run: ChallengeRunFieldsFragment; onDone: () => void }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [state, complete] = useMutation(CompleteChallengeMutation);
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const res = await complete({ runId: run.id, answers: run.challenge.questions.map((q) => ({ key: q.key, answer: answers[q.key] ?? "" })) });
        if (res.error) toast.error(errorMessage(res.error));
        else {
          toast.success("Answers saved");
          onDone();
        }
      }}
    >
      {run.challenge.questions.map((q) => (
        <Field key={q.key} label={q.prompt}>
          {(p) =>
            q.kind === "CHOICE" ? (
              <NativeSelect {...p} value={answers[q.key] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [q.key]: e.target.value }))} required>
                <option value="" disabled>
                  Choose…
                </option>
                {q.options.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </NativeSelect>
            ) : (
              <Input {...p} maxLength={300} required value={answers[q.key] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [q.key]: e.target.value }))} />
            )
          }
        </Field>
      ))}
      <Button type="submit" variant="accent" disabled={state.fetching}>
        {state.fetching ? <Loader2 className="animate-spin" /> : <Check />} Submit answers
      </Button>
    </form>
  );
}

export default function MatchDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [{ data, fetching, error }, refetch] = useQuery({ query: MatchDetailQuery, variables: { id } });
  const [, confirmMilestone] = useMutation(ConfirmMilestoneMutation);
  const [statusState, updateStatus] = useMutation(UpdateRelationshipStatusMutation);
  const [, respondStatus] = useMutation(RespondToRelationshipStatusMutation);
  const [, updateProgress] = useMutation(UpdateConnectionProgressMutation);
  const [, setAnniversary] = useMutation(SetAnniversaryMutation);
  const [startState, startChallenge] = useMutation(StartChallengeMutation);
  const [unmatchState, unmatch] = useMutation(UnmatchMutation);
  const [startersState, starters] = useMutation(ConversationStartersMutation);
  const [ideasState, ideas] = useMutation(DateIdeasMutation);
  const [gifting, setGifting] = useState(false);
  const [confirmUnmatch, setConfirmUnmatch] = useState(false);
  const [statusChoice, setStatusChoice] = useState<RelationshipStatus | "">("");
  const [cupid, setCupid] = useState<{ title: string; suggestions: string[]; notice?: string | null } | null>(null);

  const reload = () => refetch({ requestPolicy: "network-only" });
  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={reload} />;
  if (fetching && !data) return <Skeleton className="h-[60vh]" />;
  const m = data?.matchDetails;
  if (!m || m.endedAt) return <EmptyState icon={<HeartCrack />} title="This connection isn't available" body="It may have ended. You can always meet new people in Discover." action={<Button asChild><Link href="/app/matches">Back to matches</Link></Button>} />;
  const other = m.otherProfile;
  const j = m.journey;
  const runs = data?.challengeRuns ?? [];
  const startedIds = new Set(runs.filter((r) => !r.completedAt).map((r) => r.challenge.id));
  const availableChallenges = (data?.challenges ?? []).filter((c) => (c.audience !== "DATING" || m.mode === "DATING") && c.audience !== "GROUP");

  async function act<T>(p: Promise<{ error?: unknown; data?: T }>, success?: string) {
    const res = await p;
    if (res.error) toast.error(errorMessage(res.error as never));
    else {
      if (success) toast.success(success);
      reload();
    }
  }

  return (
    <div className="space-y-6" data-mode={m.mode}>
      <Card className="flex flex-wrap items-center gap-4 p-5">
        <Avatar seed={other?.avatarSeed ?? m.id} name={other?.displayName ?? "?"} photoUrl={other?.photos[0]?.url} size={72} verified={other?.isPhotoVerified} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-extrabold text-plum">
              You & {other?.displayName}
            </h1>
            <Badge tone={m.mode === "DATING" ? "coral" : "lavender"}>{m.mode === "DATING" ? "Dating" : "Friends"}</Badge>
            {m.source === "CHEMISTRY" ? <Badge tone="accent">Met through Chemistry</Badge> : null}
            <TrustBadges demo={other?.isDemo} />
          </div>
          <p className="mt-1 text-sm text-plum-muted">Connected {new Date(m.createdAt).toLocaleDateString("en-NG", { day: "numeric", month: "long" })}</p>
          {other ? <div className="mt-2"><IntentionBadges intentions={other.intentions} /></div> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {m.conversationId ? (
            <Button asChild variant="accent">
              <Link href={`/app/messages/${m.conversationId}`}>
                <MessageCircle /> Message
              </Link>
            </Button>
          ) : null}
          <Button variant="soft" onClick={() => setGifting(true)}>
            <Gift /> Gift
          </Button>
          {other ? (
            <Button asChild variant="outline">
              <Link href={`/app/profile/${other.id}`}>Profile</Link>
            </Button>
          ) : null}
        </div>
      </Card>

      {j ? (
        <section aria-labelledby="journey-title">
          <SectionTitle
            action={
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => act(updateProgress({ matchId: m.id, input: { paused: !j.paused } }), j.paused ? "Journey resumed" : "Journey paused")}>
                  {j.paused ? <Play /> : <Pause />} {j.paused ? "Resume" : "Pause"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => act(updateProgress({ matchId: m.id, input: { hidden: !j.hiddenByMe } }), j.hiddenByMe ? "Journey visible" : "Journey hidden for you")}>
                  <EyeOff /> {j.hiddenByMe ? "Show" : "Hide"}
                </Button>
              </div>
            }
          >
            <span id="journey-title">Our Connection Journey</span>
          </SectionTitle>
          {j.hiddenByMe ? (
            <Card className="p-5 text-sm text-plum-muted">You&apos;ve hidden this journey. It&apos;s still here whenever you want to see it.</Card>
          ) : (
            <Card className="space-y-6 p-5">
              <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {j.stages.map((s) => (
                  <li key={s.key} className="text-center">
                    <span className={cn("mx-auto grid size-10 place-items-center rounded-full text-sm font-extrabold", s.reached ? "bg-accent-strong text-white" : "bg-plum/6 text-plum-muted")}>{s.stage}</span>
                    <span className={cn("mt-1.5 block text-xs font-semibold", s.reached ? "text-plum" : "text-plum-muted")}>{s.title}</span>
                  </li>
                ))}
              </ol>
              <p className="rounded-2xl bg-accent-soft p-3 text-sm text-accent-ink">
                <strong>{j.stages[j.stage - 1]?.title}:</strong> {j.stages[j.stage - 1]?.description}
                {j.paused ? " (Paused: no suggestions or nudges.)" : ""}
              </p>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <p className="text-sm font-bold text-plum">Milestones</p>
                  <ul className="mt-2 space-y-2">
                    {j.milestones.map((ms) => (
                      <li key={ms.key} className="flex items-start gap-3 text-sm">
                        <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", ms.achieved ? "bg-mint text-mint-deep" : "border border-plum/20")}>{ms.achieved ? <Check className="size-3" /> : null}</span>
                        <span className="min-w-0 flex-1">
                          <span className="font-semibold text-plum">{ms.title}</span>
                          <span className="block text-xs text-plum-muted">{ms.description}</span>
                          {ms.kind === "MUTUAL" && !ms.achieved ? (
                            <span className="mt-1 flex flex-wrap items-center gap-2">
                              <Button size="sm" variant={ms.confirmedByMe ? "outline" : "soft"} onClick={() => act(confirmMilestone({ matchId: m.id, key: ms.key as MutualMilestoneKey, confirmed: !ms.confirmedByMe }))}>
                                {ms.confirmedByMe ? "Undo my confirmation" : "Confirm"}
                              </Button>
                              <span className="text-xs text-plum-muted">{ms.confirmedByThem ? "They confirmed" : ms.confirmedByMe ? "Waiting for them" : "Needs you both"}</span>
                            </span>
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-4">
                  <div className="rounded-2xl border border-plum/8 p-4">
                    <p className="text-sm font-bold text-plum">Relationship label</p>
                    <p className="mt-1 text-sm text-plum-muted">
                      Current: <strong className="text-plum">{RELATIONSHIP_STATUS_LABEL[j.relationshipStatus]}</strong>. Labels only change when you both agree.
                    </p>
                    {j.proposedStatus ? (
                      j.proposedByMe ? (
                        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-cream p-3 text-sm">
                          <span>You suggested “{RELATIONSHIP_STATUS_LABEL[j.proposedStatus]}”. Waiting for them.</span>
                          <Button size="sm" variant="ghost" onClick={() => act(respondStatus({ matchId: m.id, accept: false }), "Suggestion withdrawn")}>
                            Withdraw
                          </Button>
                        </div>
                      ) : (
                        <div className="mt-3 rounded-xl bg-accent-soft p-3 text-sm text-accent-ink">
                          <p>
                            {other?.displayName} suggested “{RELATIONSHIP_STATUS_LABEL[j.proposedStatus]}”. Only accept if it feels right.
                          </p>
                          <div className="mt-2 flex gap-2">
                            <Button size="sm" variant="accent" onClick={() => act(respondStatus({ matchId: m.id, accept: true }), "Label updated")}>
                              Accept
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => act(respondStatus({ matchId: m.id, accept: false }))}>
                              Not now
                            </Button>
                          </div>
                        </div>
                      )
                    ) : null}
                    <div className="mt-3 flex gap-2">
                      <NativeSelect aria-label="Suggest a label" value={statusChoice} onChange={(e) => setStatusChoice(e.target.value as RelationshipStatus)} className="h-10">
                        <option value="">Suggest a label…</option>
                        {j.availableStatuses
                          .filter((s) => s !== j.relationshipStatus)
                          .map((s) => (
                            <option key={s} value={s}>
                              {RELATIONSHIP_STATUS_LABEL[s]}
                            </option>
                          ))}
                      </NativeSelect>
                      <Button
                        variant="soft"
                        disabled={!statusChoice || statusState.fetching}
                        onClick={async () => {
                          if (!statusChoice) return;
                          await act(updateStatus({ matchId: m.id, status: statusChoice }), statusChoice === "NONE" ? "Label removed" : "Suggestion sent");
                          setStatusChoice("");
                        }}
                      >
                        Send
                      </Button>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-plum/8 p-4">
                    <Field label="Anniversary (optional)" hint="A date you both want to remember. Either of you can change it.">
                      {(p) => <Input {...p} type="date" value={j.anniversaryOn ?? ""} onChange={(e) => act(setAnniversary({ matchId: m.id, date: e.target.value || null }), "Anniversary saved")} />}
                    </Field>
                  </div>
                  {j.suggestions.length ? (
                    <div className="rounded-2xl border border-plum/8 p-4">
                      <p className="flex items-center gap-2 text-sm font-bold text-plum">
                        <Sparkles className="size-4 text-accent-strong" /> Ideas, no pressure
                      </p>
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-plum-muted">
                        {j.suggestions.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              </div>
            </Card>
          )}
        </section>
      ) : null}

      <section aria-labelledby="challenges-title">
        <SectionTitle>
          <span id="challenges-title" className="flex items-center gap-2">
            <Trophy className="size-5 text-accent-strong" /> Challenges
          </span>
        </SectionTitle>
        <div className="grid gap-4 lg:grid-cols-2">
          {runs.map((r) => (
            <Card key={r.id} className="p-5">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent-ink">
                  <Icon name={r.challenge.icon} className="size-5" />
                </span>
                <div>
                  <p className="font-display font-bold text-plum">{r.challenge.title}</p>
                  <p className="text-xs text-plum-muted">{r.completedAt ? "Completed by you both" : r.iCompleted ? `Waiting for ${other?.displayName}` : r.partnerCompleted ? `${other?.displayName} answered. Your turn!` : "Not answered yet"}</p>
                </div>
              </div>
              <div className="mt-4">
                {!r.iCompleted ? (
                  <ChallengeForm run={r} onDone={reload} />
                ) : (
                  <ul className="space-y-2 text-sm">
                    {r.challenge.questions.map((q) => (
                      <li key={q.key} className="rounded-xl bg-cream p-3">
                        <p className="text-xs font-bold text-plum-muted">{q.prompt}</p>
                        <p className="mt-1 text-plum">
                          <strong>You:</strong> {r.myAnswers.find((a) => a.key === q.key)?.answer}
                        </p>
                        <p className="text-plum">
                          <strong>{other?.displayName}:</strong> {r.partnerAnswers.find((a) => a.key === q.key)?.answer ?? <em className="text-plum-muted">waiting…</em>}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>
          ))}
          <Card className="p-5">
            <p className="font-display font-bold text-plum">Start a challenge</p>
            <p className="text-sm text-plum-muted">You&apos;ll each answer privately, then see each other&apos;s answers.</p>
            <div className="mt-3 grid gap-2">
              {availableChallenges.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={startState.fetching || startedIds.has(c.id)}
                  onClick={() => act(startChallenge({ challengeId: c.id, matchId: m.id }), `“${c.title}” started`)}
                  className="flex items-center gap-3 rounded-2xl border border-plum/8 p-3 text-left transition hover:border-plum/20 disabled:opacity-50"
                >
                  <Icon name={c.icon} className="size-5 text-accent-strong" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-plum">{c.title}</span>
                    <span className="block truncate text-xs text-plum-muted">{c.description}</span>
                  </span>
                  {startedIds.has(c.id) ? <Badge tone="warning">In progress</Badge> : null}
                </button>
              ))}
            </div>
          </Card>
        </div>
      </section>

      <section aria-labelledby="cupid-title" className="grid gap-4 md:grid-cols-3">
        <Card className="p-5 md:col-span-2">
          <p id="cupid-title" className="flex items-center gap-2 font-display font-bold text-plum">
            <Bot className="size-5 text-accent-strong" /> Cupid AI
          </p>
          <p className="mt-1 text-sm text-plum-muted">Suggestions only. You choose what to say, and nothing is sent for you.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="soft"
              disabled={startersState.fetching}
              onClick={async () => {
                const res = await starters({ matchId: m.id });
                if (res.error) toast.error(errorMessage(res.error));
                else setCupid({ title: "Conversation starters", ...res.data!.generateConversationStarters });
              }}
            >
              {startersState.fetching ? <Loader2 className="animate-spin" /> : <MessageCircle />} Conversation starters
            </Button>
            <Button
              variant="soft"
              disabled={ideasState.fetching}
              onClick={async () => {
                const res = await ideas({ input: { matchId: m.id } });
                if (res.error) toast.error(errorMessage(res.error));
                else setCupid({ title: m.mode === "DATING" ? "Date ideas" : "Hangout ideas", ...res.data!.suggestDateIdeas });
              }}
            >
              {ideasState.fetching ? <Loader2 className="animate-spin" /> : <CalendarHeart />} {m.mode === "DATING" ? "Date ideas" : "Hangout ideas"}
            </Button>
          </div>
        </Card>
        <Card className="p-5">
          <p className="flex items-center gap-2 font-display font-bold text-plum">
            <ShieldCheck className="size-5 text-success" /> Meeting up?
          </p>
          <p className="mt-1 text-sm text-plum-muted">Schedule a safety check-in and meet somewhere public.</p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link href="/app/settings#safety">Set up a check-in</Link>
          </Button>
        </Card>
      </section>

      <div className="flex justify-end">
        <Button variant="ghost" className="text-danger" onClick={() => setConfirmUnmatch(true)}>
          <HeartCrack /> Unmatch
        </Button>
      </div>

      <Dialog open={Boolean(cupid)} onOpenChange={(o) => !o && setCupid(null)}>
        <DialogContent title={cupid?.title ?? ""} description={cupid?.notice ?? undefined}>
          <ul className="space-y-2">
            {cupid?.suggestions.map((s) => (
              <li key={s} className="flex items-start gap-2 rounded-2xl bg-cream p-3 text-sm text-plum">
                <span className="flex-1">{s}</span>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Copy suggestion"
                  onClick={() => {
                    void navigator.clipboard.writeText(s);
                    toast.success("Copied");
                  }}
                >
                  <Copy />
                </Button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={confirmUnmatch}
        onOpenChange={setConfirmUnmatch}
        title={`Unmatch ${other?.displayName}?`}
        description="The chat closes for you both and they won't be notified. This can't be undone (but you can both like each other again later)."
        confirmLabel="Unmatch"
        busy={unmatchState.fetching}
        onConfirm={async () => {
          const res = await unmatch({ matchId: m.id });
          if (res.error) toast.error(errorMessage(res.error));
          else router.replace("/app/matches");
        }}
      />
      {other ? <GiftPicker open={gifting} onOpenChange={setGifting} recipient={{ id: other.id, name: other.displayName }} mode={m.mode} /> : null}
    </div>
  );
}
