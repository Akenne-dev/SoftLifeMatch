"use client";

import { Loader2, Star, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation } from "urql";
import { VerifiedTick } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/profile-art";
import { Badge, Dialog, DialogContent, Field, Textarea } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { RemoveVouchMutation, WriteVouchMutation } from "@/graphql/documents/extras";
import { timeAgo } from "@/lib/utils";

interface Vouch {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; displayName: string; avatarSeed: string; isPhotoVerified: boolean; photos: { id: string; url?: string | null }[] };
}

/** What friends say about someone. Two or more vouches earns the "Vouched" badge. */
export function VouchBadge({ count }: { count: number }) {
  return count >= 2 ? (
    <Badge tone="accent">
      <Star className="size-3.5" /> Vouched by {count}
    </Badge>
  ) : null;
}

export function Vouches({ vouches, name, subjectId, isMe, canVouch, onChanged }: { vouches: Vouch[]; name: string; subjectId: string; isMe: boolean; canVouch: boolean; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [state, write] = useMutation(WriteVouchMutation);
  const [, remove] = useMutation(RemoveVouchMutation);

  async function submit() {
    const res = await write({ subjectId, body: text });
    if (res.error) return toast.error(errorMessage(res.error));
    toast.success(`Your vouch for ${name} is up ⭐`);
    setText("");
    setOpen(false);
    onChanged();
  }

  if (!vouches.length && !canVouch) return null;
  return (
    <section aria-labelledby="vouch-title" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="vouch-title" className="font-display text-lg font-bold text-ink">
          What friends say
        </h2>
        {canVouch ? (
          <Button size="sm" variant="soft" onClick={() => setOpen(true)}>
            <Star /> Vouch for {name}
          </Button>
        ) : null}
      </div>
      {vouches.length ? (
        <ul className="space-y-2">
          {vouches.map((v) => (
            <li key={v.id} className="flex items-start gap-3 rounded-2xl theme-ivory p-3 shadow-soft">
              <Avatar seed={v.author.avatarSeed} name={v.author.displayName} photoUrl={v.author.photos[0]?.url} size={36} href={`/app/profile/${v.author.id}`} />
              <div className="min-w-0 flex-1 text-sm">
                <p className="text-ink">“{v.body}”</p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  <Link href={`/app/profile/${v.author.id}`} className="font-semibold hover:underline">
                    {v.author.displayName}
                  </Link>{" "}
                  <VerifiedTick verified={v.author.isPhotoVerified} /> · {timeAgo(v.createdAt)} ago
                </p>
              </div>
              {isMe ? (
                <button
                  type="button"
                  aria-label="Remove this vouch"
                  className="rounded-full p-1 text-ink-muted hover:text-ink"
                  onClick={async () => {
                    const res = await remove({ id: v.id });
                    if (res.error) toast.error(errorMessage(res.error));
                    else onChanged();
                  }}
                >
                  <X className="size-4" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-muted">No vouches yet. Be the first to say something nice.</p>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={`Vouch for ${name}`} description="One or two honest, kind sentences. Everyone who views their profile can read it.">
          <div className="space-y-3">
            <Field label="Your vouch">{(f) => <Textarea {...f} rows={3} maxLength={140} value={text} onChange={(e) => setText(e.target.value)} placeholder={`${name} is the funniest person I know…`} />}</Field>
            <p className="text-right text-xs text-ink-muted">{text.length}/140</p>
            <Button variant="accent" className="w-full" disabled={state.fetching || text.trim().length < 3} onClick={submit}>
              {state.fetching ? <Loader2 className="animate-spin" /> : <Star />} Post vouch
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
