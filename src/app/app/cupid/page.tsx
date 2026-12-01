"use client";

import { Bot, CalendarHeart, Copy, Info, Loader2, MessageCircle, PenLine } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { PageHeader } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Badge, Card, ErrorNotice, Field, Input, NativeSelect, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ConversationStartersMutation, CupidQuery, DateIdeasMutation, GenerateBioMutation, UpdateProfileMutation } from "@/graphql/documents/engage";

type Result = { suggestions: string[]; source: string; notice?: string | null };

function Suggestions({ result, onUse }: { result: Result | null; onUse?: (s: string) => void }) {
  if (!result) return null;
  return (
    <div className="mt-4 space-y-2">
      <div className="flex items-center gap-2">
        <Badge tone={result.source === "AI" ? "lavender" : "neutral"}>{result.source === "AI" ? "AI suggestions" : "Built-in suggestions"}</Badge>
        {result.notice ? <span className="text-xs text-ink-muted">{result.notice}</span> : null}
      </div>
      {result.suggestions.map((s) => (
        <div key={s} className="flex items-start gap-2 rounded-2xl bg-canvas p-3 text-sm text-ink">
          <span className="flex-1">{s}</span>
          {onUse ? (
            <Button size="sm" variant="soft" onClick={() => onUse(s)}>
              Use
            </Button>
          ) : null}
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Copy"
            onClick={() => {
              void navigator.clipboard.writeText(s);
              toast.success("Copied");
            }}
          >
            <Copy />
          </Button>
        </div>
      ))}
    </div>
  );
}

export default function CupidPage() {
  const [{ data, fetching, error }] = useQuery({ query: CupidQuery });
  const [bioState, genBio] = useMutation(GenerateBioMutation);
  const [startersState, genStarters] = useMutation(ConversationStartersMutation);
  const [ideasState, genIdeas] = useMutation(DateIdeasMutation);
  const [, updateProfile] = useMutation(UpdateProfileMutation);
  const [tone, setTone] = useState("warm");
  const [highlights, setHighlights] = useState("");
  const [bioResult, setBioResult] = useState<Result | null>(null);
  const [matchId, setMatchId] = useState("");
  const [startersResult, setStartersResult] = useState<Result | null>(null);
  const [ideaMatch, setIdeaMatch] = useState("");
  const [budget, setBudget] = useState("moderate");
  const [vibe, setVibe] = useState("relaxed");
  const [ideasResult, setIdeasResult] = useState<Result | null>(null);

  if (error && !data) return <ErrorNotice message={errorMessage(error)} />;
  if (fetching && !data) return <Skeleton className="h-96" />;
  const matches = data?.myMatches.nodes ?? [];

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Cupid AI" title="A little help, never a ghostwriter" description="Cupid suggests; you decide. It never sends messages for you, and it only sees public profile details, never your email, phone, birthday, location or chats." />
      {!data?.appConfig.aiConfigured ? (
        <p className="flex items-start gap-2 rounded-2xl border border-ink/10 theme-ivory p-4 text-sm text-ink-muted">
          <Info className="mt-0.5 size-4 shrink-0" /> The AI model isn&apos;t switched on in this environment, so Cupid uses built-in suggestions based on your profile. They&apos;re clearly labelled.
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <p className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <PenLine className="size-5 text-accent-ink" /> Bio ideas
          </p>
          {data?.me?.profile?.bio ? <p className="mt-2 rounded-xl bg-canvas p-3 text-sm text-ink-muted">Current: {data.me.profile.bio}</p> : null}
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Tone">
              {(p) => (
                <NativeSelect {...p} value={tone} onChange={(e) => setTone(e.target.value)}>
                  <option value="warm">Warm</option>
                  <option value="playful">Playful</option>
                  <option value="confident">Confident</option>
                  <option value="intentional">Intentional</option>
                </NativeSelect>
              )}
            </Field>
            <Field label="Things to mention">{(p) => <Input {...p} maxLength={120} value={highlights} onChange={(e) => setHighlights(e.target.value)} placeholder="film photography, jollof" />}</Field>
          </div>
          <Button
            className="mt-3"
            variant="accent"
            disabled={bioState.fetching}
            onClick={async () => {
              const res = await genBio({ input: { currentBio: data?.me?.profile?.bio ?? null, tone, highlights: highlights.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 5) } });
              if (res.error) toast.error(errorMessage(res.error));
              else setBioResult(res.data!.generateBioSuggestions);
            }}
          >
            {bioState.fetching ? <Loader2 className="animate-spin" /> : <Bot />} Suggest bios
          </Button>
          <Suggestions
            result={bioResult}
            onUse={async (s) => {
              const res = await updateProfile({ input: { bio: s.slice(0, 500) } });
              if (res.error) toast.error(errorMessage(res.error));
              else toast.success("Bio updated. Edit it anytime in your profile.");
            }}
          />
        </Card>

        <Card className="p-6">
          <p className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <MessageCircle className="size-5 text-accent-ink" /> Conversation starters
          </p>
          <Field label="For" className="mt-3">
            {(p) => (
              <NativeSelect {...p} value={matchId} onChange={(e) => setMatchId(e.target.value)}>
                <option value="">Choose a connection…</option>
                {matches.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.otherProfile?.displayName} ({m.mode === "DATING" ? "dating" : "friends"})
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Button
            className="mt-3"
            variant="accent"
            disabled={!matchId || startersState.fetching}
            onClick={async () => {
              const res = await genStarters({ matchId });
              if (res.error) toast.error(errorMessage(res.error));
              else setStartersResult(res.data!.generateConversationStarters);
            }}
          >
            {startersState.fetching ? <Loader2 className="animate-spin" /> : <Bot />} Get starters
          </Button>
          <Suggestions result={startersResult} />
        </Card>

        <Card className="p-6 lg:col-span-2">
          <p className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <CalendarHeart className="size-5 text-accent-ink" /> Date & hangout ideas
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="With (optional)">
              {(p) => (
                <NativeSelect {...p} value={ideaMatch} onChange={(e) => setIdeaMatch(e.target.value)}>
                  <option value="">Anyone</option>
                  {matches.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.otherProfile?.displayName}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <Field label="Budget">
              {(p) => (
                <NativeSelect {...p} value={budget} onChange={(e) => setBudget(e.target.value)}>
                  <option value="low">Low</option>
                  <option value="moderate">Moderate</option>
                  <option value="splurge">Treat yourselves</option>
                </NativeSelect>
              )}
            </Field>
            <Field label="Vibe">
              {(p) => (
                <NativeSelect {...p} value={vibe} onChange={(e) => setVibe(e.target.value)}>
                  <option value="relaxed">Relaxed</option>
                  <option value="adventurous">Adventurous</option>
                  <option value="romantic">Romantic</option>
                  <option value="creative">Creative</option>
                </NativeSelect>
              )}
            </Field>
          </div>
          <Button
            className="mt-3"
            variant="accent"
            disabled={ideasState.fetching}
            onClick={async () => {
              const res = await genIdeas({ input: { matchId: ideaMatch || null, budget, vibe, city: data?.me?.profile?.city ?? null } });
              if (res.error) toast.error(errorMessage(res.error));
              else setIdeasResult(res.data!.suggestDateIdeas);
            }}
          >
            {ideasState.fetching ? <Loader2 className="animate-spin" /> : <Bot />} Suggest ideas
          </Button>
          <Suggestions result={ideasResult} />
        </Card>
      </div>
    </div>
  );
}
