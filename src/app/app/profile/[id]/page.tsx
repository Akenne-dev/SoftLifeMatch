"use client";

import { ArrowLeft, Banknote, Ban, Flag, Gift, Heart, Loader2, MessageCircle, MoreHorizontal, Pencil, Smile, Users } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { ReportDialog } from "@/components/app/common";
import { ConnectionBadge, EndConnectionButton } from "@/components/app/connection-status";
import { GiftPicker } from "@/components/app/gift-picker";
import { MatchCelebration } from "@/components/app/match-celebration";
import { ProfileShowcase } from "@/components/app/profile-showcase";
import { SoftCashSender } from "@/components/app/softcash-sender";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogContent, EmptyState, ErrorNotice, Field, Input, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ProfileQuery, SendLikeMutation, SetProfileLikeMutation } from "@/graphql/documents/connect";
import { SendComplimentMutation } from "@/graphql/documents/engage";
import { BlockUserMutation, ReportUserMutation } from "@/graphql/documents/trust";
import type { ConnectionMode } from "@/graphql/generated/graphql";

export default function ProfileViewPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [{ data, fetching, error }, refetch] = useQuery({ query: ProfileQuery, variables: { id } });
  const [likeState, like] = useMutation(SendLikeMutation);
  const [profileLikeState, setProfileLike] = useMutation(SetProfileLikeMutation);
  const [blockState, block] = useMutation(BlockUserMutation);
  const [reportState, report] = useMutation(ReportUserMutation);
  const [complimentState, compliment] = useMutation(SendComplimentMutation);
  const [note, setNote] = useState("");
  const [likeMode, setLikeMode] = useState<ConnectionMode | null>(null);
  const [menu, setMenu] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [gifting, setGifting] = useState(false);
  const [dashing, setDashing] = useState(false);
  const [complimenting, setComplimenting] = useState(false);
  const [complimentText, setComplimentText] = useState("");
  const [celebrate, setCelebrate] = useState<Parameters<typeof MatchCelebration>[0]["match"]>(null);

  if (error) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (fetching && !data) return <Skeleton className="h-[70vh]" />;
  const p = data?.profile;
  if (!p) return <EmptyState icon={<Users />} title="Profile not available" body="This profile may be private, paused or no longer on SoftLifeMatch." action={<Button asChild><Link href="/app/discover">Back to Discover</Link></Button>} />;

  const rel = p.relationship;
  const availableModes: ConnectionMode[] = [...(p.datingEnabled ? (["DATING"] as const) : []), ...(p.friendshipEnabled ? (["FRIENDSHIP"] as const) : [])];

  async function sendLike() {
    if (!likeMode || !p) return;
    const res = await like({ input: { profileId: p.id, mode: likeMode, comment: note || null } });
    if (res.error) return toast.error(errorMessage(res.error));
    const r = res.data!.sendLike;
    setLikeMode(null);
    setNote("");
    if (r.isNewMatch && r.match) setCelebrate({ id: r.match.id, mode: r.match.mode, conversationId: r.match.conversationId, name: p.displayName, seed: p.avatarSeed, photoUrl: p.photos[0]?.url });
    else toast.success("Sent! They'll see it in their likes.");
    refetch({ requestPolicy: "network-only" });
  }

  const totalsLike = p.isMe
    ? undefined
    : {
        liked: p.likedByViewer,
        busy: profileLikeState.fetching,
        onToggle: async () => {
          const res = await setProfileLike({ profileId: p.id, liked: !p.likedByViewer });
          if (res.error) toast.error(errorMessage(res.error));
          else refetch({ requestPolicy: "network-only" });
        },
      };

  return (
    <div data-mode={rel?.matchMode ?? (p.datingEnabled ? "DATING" : "FRIENDSHIP")} className="space-y-3">
      {p.isMe ? (
        <Link href="/app/profile" className="inline-flex items-center gap-2 rounded-full px-2 py-1.5 text-sm font-semibold text-ink hover:bg-ink/5">
          <ArrowLeft className="size-5" /> Back to your profile
        </Link>
      ) : (
        <button type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push("/app/discover"))} className="inline-flex items-center gap-2 rounded-full px-2 py-1.5 text-sm font-semibold text-ink hover:bg-ink/5">
          <ArrowLeft className="size-5" /> Back
        </button>
      )}
      <ProfileShowcase
        p={p}
        canVouch={Boolean(rel?.matchId) && !p.isMe}
        onChanged={() => refetch({ requestPolicy: "network-only" })}
        totalsLike={totalsLike}
        actions={
          <>
              {!p.isMe ? (
                <div className="flex flex-wrap gap-2">
                  {rel?.matchId && rel.matchMode ? (
                    <>
                      <ConnectionBadge mode={rel.matchMode} className="min-h-11 px-4 text-sm" />
                      {rel.conversationId ? (
                        <Button asChild variant="accent">
                          <Link href={`/app/messages/${rel.conversationId}`}>
                            <MessageCircle /> Message
                          </Link>
                        </Button>
                      ) : null}
                      <Button variant="soft" onClick={() => setGifting(true)}>
                        <Gift /> Send a gift
                      </Button>
                      <Button asChild variant="outline">
                        <Link href={`/app/matches/${rel.matchId}`}>Our journey</Link>
                      </Button>
                      <EndConnectionButton matchId={rel.matchId} mode={rel.matchMode} name={p.displayName} onEnded={() => refetch({ requestPolicy: "network-only" })} />
                    </>
                  ) : (
                    availableModes.map((m) =>
                      rel?.likedByMe.includes(m) ? (
                        <Button key={m} variant="outline" disabled>
                          {m === "DATING" ? "Interest sent" : "Friend request sent"}
                        </Button>
                      ) : (
                        <Button key={m} variant={m === "DATING" ? "accent" : "soft"} onClick={() => setLikeMode(m)} data-mode={m}>
                          {m === "DATING" ? <Heart /> : <Users />} {m === "DATING" ? (rel?.likesMe.includes("DATING") ? "Like back" : "Interested") : rel?.likesMe.includes("FRIENDSHIP") ? "Accept friend" : "Be friends"}
                        </Button>
                      ),
                    )
                  )}
                  <Button variant="soft" onClick={() => setDashing(true)}>
                    <Banknote /> Dash SoftCash
                  </Button>
                  <div className="relative">
                    <Button variant="ghost" size="icon" onClick={() => setMenu((m) => !m)} aria-label="More options" aria-expanded={menu}>
                      <MoreHorizontal />
                    </Button>
                    {menu ? (
                      <div className="absolute right-0 z-20 mt-1 w-56 rounded-2xl border border-ink/10 theme-ivory p-1.5 shadow-lift" role="menu">
                        <button role="menuitem" className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-ink hover:bg-canvas" onClick={() => { setMenu(false); setComplimenting(true); }}>
                          <Smile className="size-4" /> Send anonymous compliment
                        </button>
                        <button role="menuitem" className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-ink hover:bg-canvas" onClick={() => { setMenu(false); setReporting(true); }}>
                          <Flag className="size-4" /> Report
                        </button>
                        <button role="menuitem" className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-danger hover:bg-canvas" onClick={() => { setMenu(false); setConfirmBlock(true); }}>
                          <Ban className="size-4" /> Block
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="space-y-2 rounded-2xl bg-accent-soft/60 p-3 text-sm text-ink">
                  <p>This is how other members see your profile.</p>
                  <Button asChild variant="accent" className="w-full">
                    <Link href="/app/profile?edit=basics">
                      <Pencil /> Edit profile
                    </Link>
                  </Button>
                </div>
              )}
          </>
        }
      />

      <Dialog open={Boolean(likeMode)} onOpenChange={(o) => !o && setLikeMode(null)}>
        <DialogContent title={likeMode === "DATING" ? `Let ${p.displayName} know you're interested` : `Be friends with ${p.displayName}`} description="Add an optional note. It's a great way to stand out.">
          <Field label="Note (optional)">{(f) => <Input {...f} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder={p.prompts[0] ? `About “${p.prompts[0].prompt}”…` : "Say something friendly…"} />}</Field>
          <Button variant="accent" className="mt-4 w-full" onClick={sendLike} disabled={likeState.fetching}>
            {likeState.fetching ? <Loader2 className="animate-spin" /> : likeMode === "DATING" ? <Heart /> : <Users />} Send
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={complimenting} onOpenChange={setComplimenting}>
        <DialogContent title="Send an anonymous compliment" description="Kind words only. They won't see your name, but our safety team can if it's reported. Limited to one per person per week.">
          <Field label="Compliment">{(f) => <Input {...f} maxLength={200} value={complimentText} onChange={(e) => setComplimentText(e.target.value)} placeholder="Your energy in your prompts is lovely!" />}</Field>
          <Button
            variant="accent"
            className="mt-4 w-full"
            disabled={complimentState.fetching || complimentText.trim().length < 3}
            onClick={async () => {
              const res = await compliment({ profileId: p.id, body: complimentText });
              if (res.error) toast.error(errorMessage(res.error));
              else {
                toast.success("Compliment sent anonymously");
                setComplimenting(false);
                setComplimentText("");
              }
            }}
          >
            <Smile /> Send compliment
          </Button>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmBlock}
        onOpenChange={setConfirmBlock}
        title={`Block ${p.displayName}?`}
        description="They won't be able to see you, message you or send gifts. Any match between you ends. They aren't notified."
        confirmLabel="Block"
        busy={blockState.fetching}
        onConfirm={async () => {
          const res = await block({ userId: p.id });
          if (res.error) toast.error(errorMessage(res.error));
          else {
            toast.success(`${p.displayName} is blocked`);
            router.replace("/app/discover");
          }
        }}
      />
      <ReportDialog
        open={reporting}
        onOpenChange={setReporting}
        title={`Report ${p.displayName}`}
        busy={reportState.fetching}
        onSubmit={async (reason, details) => {
          const res = await report({ input: { userId: p.id, reason, details: details || null } });
          if (res.error) toast.error(errorMessage(res.error));
          else {
            toast.success("Thanks. Our trust & safety team will review this.");
            setReporting(false);
          }
        }}
      />
      {!p.isMe ? <SoftCashSender open={dashing} onOpenChange={setDashing} recipient={{ id: p.id, name: p.displayName }} mode={rel?.matchMode ?? null} /> : null}
      {rel?.matchId ? <GiftPicker open={gifting} onOpenChange={setGifting} recipient={{ id: p.id, name: p.displayName }} mode={rel.matchMode ?? null} /> : null}
      <MatchCelebration match={celebrate} onClose={() => setCelebrate(null)} />
    </div>
  );
}
