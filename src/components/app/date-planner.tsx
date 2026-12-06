"use client";

import { Dices, Loader2, MapPin, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardBody, CardHeader, Field, Input } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { SendMessageMutation } from "@/graphql/documents/connect";
import { AnswerDateBetMutation, DateBetQuery, DateSpotsQuery, ProposeDateBetMutation } from "@/graphql/documents/extras";
import { naira } from "@/lib/softcash";
import { randomId } from "@/lib/utils";

/** Date ideas for their city, one tap to suggest one in the chat, and a playful "who pays?" bet in SoftCash. */
export function DatePlanner({ matchId, conversationId, city, name }: { matchId: string; conversationId: string | null; city?: string | null; name: string }) {
  const [{ data }] = useQuery({ query: DateSpotsQuery, variables: { city: city ?? null } });
  const [{ data: betData }, refetchBet] = useQuery({ query: DateBetQuery, variables: { matchId }, requestPolicy: "cache-and-network" });
  const [sending, send] = useMutation(SendMessageMutation);
  const [proposeState, propose] = useMutation(ProposeDateBetMutation);
  const [answerState, answer] = useMutation(AnswerDateBetMutation);
  const [amount, setAmount] = useState("2000000");
  const [asking, setAsking] = useState<string | null>(null);
  const bet = betData?.dateBet;

  async function suggest(spot: { name: string; area: string }) {
    if (!conversationId) return toast.error("Start a chat first.");
    setAsking(spot.name);
    const res = await send({ input: { conversationId, kind: "TEXT", body: `Date idea: ${spot.name} (${spot.area}). Want to go? 😊`, clientId: randomId("date_") } });
    setAsking(null);
    if (res.error) toast.error(errorMessage(res.error));
    else toast.success(`Sent to ${name} in your chat`);
  }

  async function respond(accept: boolean) {
    if (!bet) return;
    const res = await answer({ id: bet.id, accept });
    if (res.error) return toast.error(errorMessage(res.error));
    const r = res.data?.answerDateBet;
    if (accept) toast[r?.iPaid ? "message" : "success"](r?.iPaid ? "You lost the roulette 😅 You paid the bill!" : "You won! They paid the bill 🎉", { duration: 6000 });
    refetchBet({ requestPolicy: "network-only" });
  }

  const value = Number(amount.replace(/[^\d]/g, "")) || 0;
  return (
    <Card>
      <CardHeader title="Plan a date" description={`Ideas${city ? ` in ${city}` : ""}. Tap one to suggest it to ${name} in your chat. Meet in a public place the first time.`} />
      <CardBody className="space-y-5">
        <ul className="grid gap-2 sm:grid-cols-2">
          {(data?.dateSpots ?? []).slice(0, 6).map((s) => (
            <li key={s.name} className="flex items-start gap-3 rounded-2xl border border-ink/10 p-3">
              <MapPin className="mt-0.5 size-4 shrink-0 text-accent-ink" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{s.name}</p>
                <p className="text-xs text-ink-muted">
                  {s.area} · <Badge tone="neutral">{s.kind}</Badge>
                </p>
                <p className="mt-1 text-xs text-ink-muted">{s.note}</p>
              </div>
              <Button size="sm" variant="soft" disabled={sending.fetching && asking === s.name} onClick={() => suggest(s)} aria-label={`Suggest ${s.name}`}>
                {asking === s.name ? <Loader2 className="animate-spin" /> : <Send />}
              </Button>
            </li>
          ))}
        </ul>

        <div className="rounded-2xl bg-accent-soft p-4">
          <p className="flex items-center gap-2 font-display font-bold text-ink">
            <Dices className="size-5" aria-hidden /> Bill roulette 🎲
          </p>
          <p className="mt-1 text-sm text-ink-muted">Who pays for the date? Let chance decide. The loser dashes the winner some SoftCash. Both of you must agree.</p>
          {bet?.status === "PENDING" ? (
            bet.proposedByMe ? (
              <p className="mt-3 text-sm font-semibold text-ink">Waiting for {name} to say yes to {naira(bet.amount)}…</p>
            ) : (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-ink">{name} wants to play for {naira(bet.amount)}.</p>
                <Button size="sm" variant="accent" disabled={answerState.fetching} onClick={() => respond(true)}>
                  Roll the dice 🎲
                </Button>
                <Button size="sm" variant="outline" disabled={answerState.fetching} onClick={() => respond(false)}>
                  No thanks
                </Button>
              </div>
            )
          ) : (
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <div className="w-44">
                <Field label="The bill (SoftCash)">{(f) => <Input {...f} inputMode="numeric" value={value ? value.toLocaleString("en-NG") : ""} onChange={(e) => setAmount(e.target.value)} />}</Field>
              </div>
              <Button
                variant="accent"
                disabled={proposeState.fetching || value < 1000}
                onClick={async () => {
                  const res = await propose({ matchId, amount: value });
                  if (res.error) toast.error(errorMessage(res.error));
                  else {
                    toast.success(`Asked ${name} 🎲`);
                    refetchBet({ requestPolicy: "network-only" });
                  }
                }}
              >
                {proposeState.fetching ? <Loader2 className="animate-spin" /> : <Dices />} Challenge {name}
              </Button>
            </div>
          )}
          {bet?.status === "ACCEPTED" ? <p className="mt-3 text-sm font-semibold text-ink">Last round: {bet.iPaid ? "you paid" : "you won"} {naira(bet.amount)}.</p> : null}
        </div>
      </CardBody>
    </Card>
  );
}
