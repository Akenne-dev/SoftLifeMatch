"use client";

import { ArrowLeft, ArrowRight, Copy, Dna, Loader2, RefreshCw, Share2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { PageHeader } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { ProfileArt } from "@/components/ui/profile-art";
import { Badge, Card, Chip, ErrorNotice, NativeSelect, Progress, Skeleton, Switch } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { CalculateLoveDnaMutation, LoveDnaQuery, SubmitLoveDnaAnswersMutation, UpdateLoveDnaPrivacyMutation } from "@/graphql/documents/engage";
import type { SectionVisibility } from "@/graphql/generated/graphql";
import { COMMUNICATION_LABEL, LOVE_LANGUAGE_LABEL } from "@/lib/constants";
import { cn } from "@/lib/utils";

type Answer = { value?: string | null; values?: string[] | null; scale?: number | null };

export default function LoveDnaPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: LoveDnaQuery });
  const [submitState, submit] = useMutation(SubmitLoveDnaAnswersMutation);
  const [calcState, calculate] = useMutation(CalculateLoveDnaMutation);
  const [, updatePrivacy] = useMutation(UpdateLoveDnaPrivacyMutation);
  const [edits, setAnswers] = useState<Record<string, Answer>>({});
  const [index, setIndex] = useState(0);
  const [retake, setRetake] = useState(false);

  const answers = useMemo<Record<string, Answer>>(
    () => ({ ...Object.fromEntries((data?.myLoveDnaAnswers ?? []).map((a) => [a.questionId, { value: a.value, values: a.values, scale: a.scale }])), ...edits }),
    [data, edits],
  );

  const questions = useMemo(() => data?.loveDnaQuestions ?? [], [data]);
  const result = data?.myLoveDna;

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (fetching && !data) return <Skeleton className="h-[60vh]" />;
  if (!data) return null;

  const q = questions[index];
  const answeredCount = questions.filter((qq) => {
    const a = answers[qq.id];
    return a && (a.value || a.values?.length || a.scale);
  }).length;

  async function finish() {
    const payload = questions
      .filter((qq) => answers[qq.id])
      .map((qq) => ({ questionId: qq.id, value: answers[qq.id]!.value ?? null, values: answers[qq.id]!.values ?? null, scale: answers[qq.id]!.scale ?? null }));
    const saved = await submit({ answers: payload });
    if (saved.error) return toast.error(errorMessage(saved.error));
    const res = await calculate({});
    if (res.error) return toast.error(errorMessage(res.error));
    toast.success(`You're ${res.data!.calculateLoveDna.title}!`);
    setRetake(false);
    refetch({ requestPolicy: "network-only" });
  }

  if (result && !retake) {
    const dims = [...result.dimensions].sort((a, b) => b.score - a.score);
    const privacy = data.me?.privacy;
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader eyebrow="Love DNA" title="Your Love DNA" description="A playful self-portrait from your own answers. It's not a psychological test or a prediction." />
        <Card className="overflow-hidden">
          <div className="p-8 text-center" data-mode="DATING">
            <ProfileArt seed={data.me?.profile?.avatarSeed ?? "me"} name={data.me?.profile?.displayName ?? "You"} photoUrl={data.me?.profile?.photos[0]?.url} className="mx-auto size-20 text-xl" rounded="rounded-full" />
            <p className="mt-4 text-sm font-bold uppercase tracking-wider text-ink/70">{data.me?.profile?.displayName}&apos;s Love DNA</p>
            <h2 className="mt-1 font-display text-4xl font-extrabold text-ink">{result.title}</h2>
            <p className="mt-2 text-lg italic text-ink/80">“{result.tagline}”</p>
          </div>
          <div className="space-y-6 p-6">
            <p className="leading-relaxed text-ink">{result.summary}</p>
            <div className="space-y-3">
              {dims.map((d) => (
                <div key={d.key}>
                  <div className="flex justify-between text-sm font-semibold text-ink">
                    <span>{d.label}</span>
                    <span>{d.score}</span>
                  </div>
                  <Progress value={d.score} className="mt-1" label={d.label} />
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {result.loveLanguages.map((l) => (
                <Badge key={l} tone="coral">
                  {LOVE_LANGUAGE_LABEL[l] ?? l}
                </Badge>
              ))}
              {result.communicationStyle ? <Badge tone="lavender">{COMMUNICATION_LABEL[result.communicationStyle]}</Badge> : null}
            </div>
          </div>
        </Card>

        <Card className="space-y-4 p-6">
          <p className="font-display text-lg font-bold text-ink">Who can see it</p>
          <NativeSelect
            aria-label="Love DNA visibility"
            value={privacy?.loveDnaVisibility ?? "EVERYONE"}
            onChange={async (e) => {
              const res = await updatePrivacy({ visibility: e.target.value as SectionVisibility, sharePublicly: privacy?.shareLoveDnaPublicly ?? false });
              if (res.error) toast.error(errorMessage(res.error));
              else refetch({ requestPolicy: "network-only" });
            }}
          >
            <option value="EVERYONE">Everyone who can see my profile</option>
            <option value="CONNECTIONS">Only my connections</option>
            <option value="NOBODY">Only me</option>
          </NativeSelect>
          <Switch
            checked={privacy?.shareLoveDnaPublicly ?? false}
            onCheckedChange={async (v) => {
              const res = await updatePrivacy({ visibility: privacy?.loveDnaVisibility ?? "EVERYONE", sharePublicly: v });
              if (res.error) toast.error(errorMessage(res.error));
              else refetch({ requestPolicy: "network-only" });
            }}
            label="Shareable link"
            description="Anyone with the link can see this card (your name and Love DNA only, nothing else)."
          />
          {privacy?.shareLoveDnaPublicly && result.shareUrl ? (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="soft"
                onClick={() => {
                  void navigator.clipboard.writeText(result.shareUrl!);
                  toast.success("Link copied");
                }}
              >
                <Copy /> Copy link
              </Button>
              {typeof navigator !== "undefined" && "share" in navigator ? (
                <Button variant="outline" onClick={() => void navigator.share({ title: `My Love DNA: ${result.title}`, url: result.shareUrl! }).catch(() => undefined)}>
                  <Share2 /> Share
                </Button>
              ) : null}
            </div>
          ) : null}
        </Card>
        <Button variant="ghost" onClick={() => { setRetake(true); setIndex(0); }}>
          <RefreshCw /> Retake the quiz
        </Button>
      </div>
    );
  }

  if (!q) return null;
  const a = answers[q.id] ?? {};
  const set = (next: Answer) => setAnswers((s) => ({ ...s, [q.id]: next }));
  const isAnswered = Boolean(a.value || a.values?.length || a.scale);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow="Love DNA" title="Discover your Love DNA" description={`${questions.length} quick questions about how you connect. Answer them all to see your result.`} />
      <Progress value={((index + 1) / questions.length) * 100} label="Quiz progress" />
      <p className="mt-2 text-sm text-ink-muted">
        Question {index + 1} of {questions.length} · {q.section}
      </p>
      <Card className="mt-4 p-6">
        <p className="flex items-start gap-2 font-display text-2xl font-extrabold text-ink">
          <Dna className="mt-1 size-6 shrink-0 text-accent-ink" /> {q.prompt}
        </p>
        <div className="mt-6">
          {q.kind === "SCALE" ? (
            <div>
              <div className="flex justify-between gap-2" role="radiogroup" aria-label={q.prompt}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} role="radio" aria-checked={a.scale === n} onClick={() => set({ scale: n })} className={cn("grid size-12 place-items-center rounded-full border-2 font-display text-lg font-bold transition sm:size-14", a.scale === n ? "border-accent-strong bg-accent-strong text-white" : "border-ink/15 text-ink hover:border-ink/35")}>
                    {n}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex justify-between text-xs text-ink-muted">
                <span>{q.minLabel}</span>
                <span>{q.maxLabel}</span>
              </div>
            </div>
          ) : q.kind === "MULTI" ? (
            <div className="flex flex-wrap gap-2">
              {q.choices.map((c) => {
                const on = a.values?.includes(c.value) ?? false;
                return (
                  <Chip key={c.value} selected={on} disabled={!on && (a.values?.length ?? 0) >= (q.max ?? 3)} onClick={() => set({ values: on ? (a.values ?? []).filter((v) => v !== c.value) : [...(a.values ?? []), c.value] })}>
                    {c.label}
                  </Chip>
                );
              })}
              <p className="w-full text-xs text-ink-muted">Pick up to {q.max ?? 3}.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2" role="radiogroup" aria-label={q.prompt}>
              {q.choices.map((c) => (
                <button key={c.value} role="radio" aria-checked={a.value === c.value} onClick={() => set({ value: c.value })} className={cn("rounded-2xl border-2 px-4 py-3 text-left font-semibold transition", a.value === c.value ? "border-accent-strong bg-accent-soft text-accent-ink" : "border-ink/10 text-ink hover:border-ink/25")}>
                  {c.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </Card>
      <div className="mt-6 flex items-center justify-between">
        <Button variant="ghost" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
          <ArrowLeft /> Back
        </Button>
        {index < questions.length - 1 ? (
          <Button variant="accent" onClick={() => setIndex((i) => i + 1)} disabled={!isAnswered}>
            Next <ArrowRight />
          </Button>
        ) : (
          <Button variant="accent" size="lg" onClick={finish} disabled={answeredCount < questions.length || submitState.fetching || calcState.fetching}>
            {submitState.fetching || calcState.fetching ? <Loader2 className="animate-spin" /> : <Dna />} See my Love DNA
          </Button>
        )}
      </div>
      <p className="mt-3 text-center text-sm text-ink-muted">{answeredCount} answered</p>
    </div>
  );
}
