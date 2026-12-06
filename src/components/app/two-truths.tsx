"use client";

import { Loader2, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation } from "urql";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, Field, Input } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { GuessTwoTruthsMutation, StartTwoTruthsMutation } from "@/graphql/documents/extras";
import { cn } from "@/lib/utils";

export interface Game {
  id: string;
  authorName: string;
  authorIsMe: boolean;
  statements: string[];
  done: boolean;
  lieIndex?: number | null;
  myGuess?: number | null;
  guessedRight?: boolean | null;
}

/** Two Truths and a Lie, inside a chat. Guess the lie to win SoftCash. */
export function TwoTruthsPanel({ game, conversationId, onChanged }: { game: Game | null; conversationId: string; onChanged: () => void }) {
  const [guessState, guess] = useMutation(GuessTwoTruthsMutation);
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState(["", "", ""]);
  const [lie, setLie] = useState(2);
  const [startState, start] = useMutation(StartTwoTruthsMutation);

  async function create() {
    const res = await start({ conversationId, statements: lines, lieIndex: lie });
    if (res.error) return toast.error(errorMessage(res.error));
    toast.success("Sent! They have to guess your lie 🕵️");
    setOpen(false);
    setLines(["", "", ""]);
    onChanged();
  }

  async function pick(i: number) {
    if (!game) return;
    const res = await guess({ id: game.id, guess: i });
    if (res.error) toast.error(errorMessage(res.error));
    else {
      toast[res.data?.guessTwoTruths.guessedRight ? "success" : "message"](res.data?.guessTwoTruths.guessedRight ? "You spotted the lie! +₦3,000,000 🎉" : "Fooled! 😈 That was not the lie.");
      onChanged();
    }
  }

  const waiting = game && !game.done;
  return (
    <>
      {game ? (
        <div className="mx-4 mt-3 rounded-2xl border border-ink/10 theme-ivory p-4 sm:mx-6" aria-label="Two Truths and a Lie">
          <p className="font-display font-bold text-ink">🕵️ Two Truths and a Lie {game.authorIsMe ? "(yours)" : `from ${game.authorName}`}</p>
          <ul className="mt-2 space-y-1.5">
            {game.statements.map((s, i) => {
              const isLie = game.lieIndex === i;
              const picked = game.myGuess === i;
              const canGuess = waiting && !game.authorIsMe;
              return (
                <li key={i}>
                  <button
                    type="button"
                    disabled={!canGuess || guessState.fetching}
                    onClick={() => pick(i)}
                    className={cn("flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm", canGuess ? "border-ink/15 hover:border-accent-strong" : "border-ink/10", game.done && isLie && "border-danger/50 bg-danger/5", picked && "ring-2 ring-accent-strong")}
                  >
                    <span className="font-bold text-ink-muted">{i + 1}.</span> <span className="flex-1 text-ink">{s}</span>
                    {game.lieIndex !== null && game.lieIndex !== undefined && isLie ? <span className="text-xs font-bold text-danger">The lie</span> : null}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-ink-muted">
            {waiting ? (game.authorIsMe ? "Waiting for them to guess…" : "Which one is the lie? Guess right and win ₦3,000,000 SoftCash.") : game.guessedRight ? "Spotted! They won ₦3,000,000." : "Fooled! The author won ₦1,000,000."}
          </p>
        </div>
      ) : null}
      {!waiting ? (
        <div className="px-4 pt-2 sm:px-6">
          <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
            <Search /> Play Two Truths and a Lie
          </Button>
        </div>
      ) : null}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Two Truths and a Lie" description="Write three things about yourself. Two are true, one is a lie. They win SoftCash if they spot it.">
          <div className="space-y-3">
            {lines.map((l, i) => (
              <div key={i} className="flex items-end gap-2">
                <div className="flex-1">
                  <Field label={`Statement ${i + 1}`}>{(f) => <Input {...f} maxLength={100} value={l} onChange={(e) => setLines(lines.map((x, j) => (j === i ? e.target.value : x)))} />}</Field>
                </div>
                <button type="button" aria-pressed={lie === i} onClick={() => setLie(i)} className={cn("mb-0.5 rounded-xl border px-3 py-2 text-xs font-bold", lie === i ? "border-danger bg-danger/10 text-danger" : "border-ink/15 text-ink-muted")}>
                  {lie === i ? "The lie" : "Truth"}
                </button>
              </div>
            ))}
            <Button variant="accent" className="w-full" disabled={startState.fetching || lines.some((l) => l.trim().length < 3)} onClick={create}>
              {startState.fetching ? <Loader2 className="animate-spin" /> : null} Send the game
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
