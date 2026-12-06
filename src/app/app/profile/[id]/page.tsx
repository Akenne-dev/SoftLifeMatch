"use client";

import { Banknote, Ban, Briefcase, Dna, Flag, Gift, Heart, Loader2, Mars, MapPin, MessageCircle, MessageSquareQuote, MoreHorizontal, NonBinary, Smile, Sparkles, Target, UserRound, Users, Venus, Zap } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { ReportDialog, TrustBadges, VerifiedTick } from "@/components/app/common";
import { SoftCashSender } from "@/components/app/softcash-sender";
import { VoiceHelloPlayer } from "@/components/app/voice-hello";
import { VouchBadge, Vouches } from "@/components/app/vouches";
import { frameClass } from "@/lib/softcash";
import { ConnectionBadge, EndConnectionButton } from "@/components/app/connection-status";
import { GiftPicker } from "@/components/app/gift-picker";
import { ProfileTotals } from "@/components/app/profile-totals";
import { MatchCelebration } from "@/components/app/match-celebration";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { ProfileArt } from "@/components/ui/profile-art";
import { Badge, Card, ConfirmDialog, Dialog, DialogContent, EmptyState, ErrorNotice, Field, Input, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ProfileQuery, SendLikeMutation, SetProfileLikeMutation } from "@/graphql/documents/connect";
import { SendComplimentMutation } from "@/graphql/documents/engage";
import { BlockUserMutation, ReportUserMutation } from "@/graphql/documents/trust";
import type { ConnectionMode } from "@/graphql/generated/graphql";
import { COMMUNICATION_LABEL, CORE_VALUE_LABEL, ENERGY_LEVELS, GENDER_LABEL, INTENTION_INFO, LIFESTYLE_FIELDS, LOVE_LANGUAGE_LABEL, type LifestyleKey } from "@/lib/constants";
import { cn } from "@/lib/utils";

const GENDER_ICON = { WOMAN: Venus, MAN: Mars, NON_BINARY: NonBinary, OTHER: UserRound };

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
  const GenderIcon = p.gender ? GENDER_ICON[p.gender] : UserRound;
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

  return (
    <div className="mx-auto max-w-4xl" data-mode={rel?.matchMode ?? (p.datingEnabled ? "DATING" : "FRIENDSHIP")}>
      {/* On phones the column wrappers disappear, and `order` puts photos, details, then the rest. */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[1fr_1.1fr] md:items-start md:gap-6">
        <div className="contents md:flex md:flex-col md:gap-5">
        <div className="order-1 space-y-3">
          <ProfileArt seed={p.avatarSeed} name={p.displayName} photoUrl={p.photos[0]?.url} className={cn("aspect-[4/5] w-full text-6xl", frameClass(p.frame))} rounded="rounded-[var(--radius-panel)]" />
          {p.photos.length > 1 ? (
            <div className="grid grid-cols-3 gap-2">
              {p.photos.slice(1).map((ph) => (
                <ProfileArt key={ph.id} seed={ph.avatarSeed} name={p.displayName} photoUrl={ph.url} className="aspect-square w-full text-xl" showInitials={false} />
              ))}
            </div>
          ) : null}
        </div>

        {p.interests.length ? (
          <Card className="order-3 p-5">
            <h2 className="font-display font-bold text-ink">Interests</h2>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {p.interests.map((i) => (
                <Badge key={i.id} tone="accent">
                  <Icon name={i.icon} /> {i.name}
                </Badge>
              ))}
            </div>
          </Card>
        ) : null}

        {p.communicationStyle || p.loveLanguages.length || p.coreValues.length || p.lifestyle.length ? (
          <Card className="order-4 p-5">  
            <h2 className="font-display font-bold text-ink">{p.isMe ? "How you connect" : "How they connect"}</h2>  
            <dl className="mt-3 space-y-2 text-sm">  
              {p.communicationStyle ? (  
                <div className="flex justify-between gap-3">  
                  <dt className="text-ink-muted">Prefers</dt>  
                  <dd className="font-semibold text-ink">{COMMUNICATION_LABEL[p.communicationStyle]}</dd>  
                </div>  
              ) : null}  
              {p.loveLanguages.length ? (  
                <div className="flex justify-between gap-3">  
                  <dt className="text-ink-muted">Feels appreciated through</dt>  
                  <dd className="text-right font-semibold text-ink">{p.loveLanguages.map((l) => LOVE_LANGUAGE_LABEL[l] ?? l).join(", ")}</dd>  
                </div>  
              ) : null}  
              {p.coreValues.length ? (  
                <div className="flex justify-between gap-3">  
                  <dt className="text-ink-muted">Values</dt>  
                  <dd className="text-right font-semibold text-ink">{p.coreValues.map((v) => CORE_VALUE_LABEL[v] ?? v).join(", ")}</dd>  
                </div>  
              ) : null}  
              {p.lifestyle.map((l) => (  
                <div key={l.key} className="flex justify-between gap-3">  
                  <dt className="text-ink-muted">{LIFESTYLE_FIELDS[l.key as LifestyleKey]?.label ?? l.key}</dt>  
                  <dd className="font-semibold text-ink">{l.value}</dd>  
                </div>  
              ))}  
            </dl>  
          </Card>
        ) : null}

        {p.loveDna ? (
          <Card className="order-5 p-5">
            <h2 className="flex items-center gap-2 font-display font-bold text-ink">
              <Dna className="size-4 text-accent-ink" /> Love DNA: {p.loveDna.title}
            </h2>
            <p className="mt-1 text-sm italic text-ink-muted">“{p.loveDna.tagline}”</p>
            <div className="mt-3 space-y-2">
              {p.loveDna.dimensions
                .slice()
                .sort((a, b) => b.score - a.score)
                .slice(0, 4)
                .map((d) => (
                  <div key={d.key}>
                    <div className="flex justify-between text-xs font-semibold text-ink">
                      <span>{d.label}</span>
                      <span>{d.score}</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-ink/8">
                      <div className="h-full rounded-full bg-accent-strong" style={{ width: `${d.score}%` }} />
                    </div>
                  </div>
                ))}
            </div>
          </Card>
        ) : null}
        </div>

        <div className="contents md:flex md:flex-col md:gap-5">
        <div className="order-2 min-w-0 space-y-5 wrap-anywhere">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <TrustBadges verified={p.isPhotoVerified} />
              {p.lastActiveLabel ? <Badge tone="mint">{p.lastActiveLabel}</Badge> : null}
              {p.softCashTitle ? <Badge tone="accent">{p.softCashTitle}</Badge> : null}
              <VouchBadge count={p.vouchCount} />
              {p.mood ? <Badge tone="neutral">{p.mood}</Badge> : null}
              {p.softCashReceived > 0 ? <Badge tone="neutral">Received ₦{Math.round(p.softCashReceived).toLocaleString("en-NG")} SoftCash</Badge> : null}
            </div>
            <h1 className="mt-2 font-display text-4xl font-extrabold text-ink">
              {p.displayName}
              {p.age ? <span className="font-bold text-ink-muted">, {p.age}</span> : null} <VerifiedTick verified={p.isPhotoVerified} />
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 text-ink-muted">
              {p.city ? (
                <span className="flex items-center gap-1">
                  <MapPin className="size-4" /> {p.city}
                </span>
              ) : null}
              {p.gender ? (
                <span className="flex items-center gap-1">
                  <GenderIcon className="size-4" /> {p.gender === "OTHER" && p.genderLabel ? p.genderLabel : GENDER_LABEL[p.gender]}
                </span>
              ) : null}
              {p.pronouns ? (
                <span className="flex items-center gap-1">
                  <MessageSquareQuote className="size-4" /> {p.pronouns}
                </span>
              ) : null}
              {p.occupation ? (
                <span className="flex items-center gap-1">
                  <Briefcase className="size-4" /> {p.occupation}
                </span>
              ) : null}
            </p>
          </div>

          <ProfileTotals
            likes={p.likeCount}
            gifts={p.giftsReceivedCount}
            like={
              p.isMe
                ? undefined
                : {
                    liked: p.likedByViewer,
                    busy: profileLikeState.fetching,
                    onToggle: async () => {
                      const res = await setProfileLike({ profileId: p.id, liked: !p.likedByViewer });
                      if (res.error) toast.error(errorMessage(res.error));
                      else refetch({ requestPolicy: "network-only" });
                    },
                  }
            }
          />

          {p.voiceIntroUrl ? <VoiceHelloPlayer url={p.voiceIntroUrl} name={p.displayName} /> : null}
          <dl className="space-y-1.5 text-sm text-ink-muted">
            {p.intentions.length ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <Target className="size-4" />
                <dt>Intention:</dt>
                <dd className="font-semibold text-ink">{p.intentions.map((i) => INTENTION_INFO[i].label).join(" · ")}</dd>
              </div>
            ) : null}
            {p.energyLevels.length ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <Zap className="size-4" />
                <dt>Connection energy:</dt>
                <dd className="font-semibold text-ink">{p.energyLevels.map((l) => ENERGY_LEVELS[l - 1]?.label).join(" · ")}</dd>
              </div>
            ) : null}
          </dl>

          <Vouches vouches={p.vouches} name={p.displayName} subjectId={p.id} isMe={p.isMe} canVouch={Boolean(rel?.matchId) && !p.isMe} onChanged={() => refetch({ requestPolicy: "network-only" })} />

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
            <Button asChild variant="outline">
              <Link href="/app/profile">Edit your profile</Link>
            </Button>
          )}

          {p.bio ? <p className="leading-relaxed text-ink">{p.bio}</p> : null}

          {p.prompts.map((pr) => (
            <Card key={pr.key} className="p-4">
              <p className="text-xs font-bold text-ink-muted">{pr.prompt}</p>
              <p className="mt-1 font-display text-lg font-semibold text-ink">{pr.answer}</p>
            </Card>
          ))}
        </div>

        {p.vibeAnswers.length ? (
          <Card className="order-6 p-5">
            <h2 className="flex items-center gap-2 font-display font-bold text-ink">
              <Sparkles className="size-4 text-accent-ink" /> Vibe Check answers
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {p.vibeAnswers.map((v) => {
                const theirs = v.choice === "A" ? v.question.optionA : v.question.optionB;
                const same = !p.isMe && v.question.myChoice === v.choice;
                return (
                  <li key={v.question.id} className="flex items-center justify-between gap-3 rounded-xl bg-canvas px-3 py-2">
                    <span className="text-ink-muted">{v.question.prompt}</span>
                    <span className={cn("shrink-0 font-semibold", same ? "text-success" : "text-ink")}>
                      {theirs}
                      {same ? " · same as you" : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>
        ) : null}
        </div>
      </div>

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
