"use client";

import { ArrowLeft, ArrowRight, Dna, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { PageHeader } from "@/components/app/common";
import { LoveDnaResult } from "@/components/app/love-dna-result";
import { Button } from "@/components/ui/button";
import { Card, Chip, ErrorNotice, Progress, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { CalculateLoveDnaMutation, LoveDnaQuery, SubmitLoveDnaAnswersMutation, UpdateLoveDnaPrivacyMutation } from "@/graphql/documents/engage";
import { cn, dimOthers } from "@/lib/utils";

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
    return (
      <LoveDnaResult
        data={data}
        result={result}
        onChanged={() => refetch({ requestPolicy: "network-only" })}
        onRetake={() => {
          setRetake(true);
          setIndex(0);
        }}
        updatePrivacy={updatePrivacy}
      />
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
                  <button key={n} role="radio" aria-checked={a.scale === n} onClick={() => set({ scale: n })} className={cn("grid size-12 place-items-center rounded-full border-2 font-display text-lg font-bold transition sm:size-14", a.scale === n ? "border-accent-strong bg-accent-strong text-white" : "border-ink/15 text-ink hover:border-ink/35", dimOthers(a.scale !== undefined, a.scale === n))}>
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
                <button key={c.value} role="radio" aria-checked={a.value === c.value} onClick={() => set({ value: c.value })} className={cn("rounded-2xl border-2 px-4 py-3 text-left font-semibold transition", a.value === c.value ? "border-accent-strong bg-accent-soft text-accent-ink" : "border-ink/10 text-ink hover:border-ink/25", dimOthers(a.value !== undefined, a.value === c.value))}>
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
