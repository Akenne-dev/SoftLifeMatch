"use client";

import { Camera, Flag, Flame, HandHeart, Heart, ImagePlus, Laugh, Loader2, MessageCircle, Send, Sparkles, Trash2, Vote, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useClient, useMutation, useQuery } from "urql";
import { PageHeader, ReportDialog, TrustBadges } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/profile-art";
import { Card, ConfirmDialog, EmptyState, ErrorNotice, Input, NativeSelect, Skeleton, Switch, Tabs, TabsList, TabsTrigger, Textarea } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { CommentOnMomentMutation, CreateMomentMutation, DeleteCommentMutation, DeleteMomentMutation, MomentCommentsQuery, MomentsQuery, ReactToMomentMutation, ReportMomentMutation, VoteInPollMutation } from "@/graphql/documents/engage";
import type { MomentFieldsFragment, MomentKind, MomentScope, MomentVisibility, Reaction } from "@/graphql/generated/graphql";
import { uploadFile } from "@/lib/upload";
import { cn, timeAgo } from "@/lib/utils";

const REACTIONS: { value: Reaction; label: string; icon: typeof Heart; color: string }[] = [
  { value: "LOVE", label: "Love", icon: Heart, color: "text-coral-deep" },
  { value: "FIRE", label: "Fire", icon: Flame, color: "text-[#d9630b]" },
  { value: "LAUGH", label: "Haha", icon: Laugh, color: "text-[#b9770e]" },
  { value: "WOW", label: "Wow", icon: Sparkles, color: "text-lavender-deep" },
  { value: "HUG", label: "Hug", icon: HandHeart, color: "text-mint-deep" },
];

function Composer({ onPosted }: { onPosted: () => void }) {
  const client = useClient();
  const [kind, setKind] = useState<MomentKind>("TEXT");
  const [body, setBody] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [visibility, setVisibility] = useState<MomentVisibility>("PUBLIC");
  const [isStory, setIsStory] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [state, create] = useMutation(CreateMomentMutation);
  const fileRef = useRef<HTMLInputElement>(null);

  async function post() {
    try {
      let uploadToken: string | null = null;
      let k = kind;
      if (file) {
        setUploading(true);
        uploadToken = await uploadFile(client, file, "MOMENT_MEDIA");
        k = file.type.startsWith("video") ? "VIDEO" : "IMAGE";
      }
      const res = await create({
        input: { kind: k, body: body || null, pollOptions: k === "POLL" ? options.filter((o) => o.trim()) : null, visibility, isStory, uploadToken },
      });
      if (res.error) throw new Error(errorMessage(res.error));
      toast.success(isStory ? "Story shared for 24 hours" : "Moment shared");
      setBody("");
      setOptions(["", ""]);
      setFile(null);
      setKind("TEXT");
      onPosted();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <Card className="space-y-3 p-4">
      <Textarea aria-label="Share a moment" value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} rows={2} placeholder={kind === "POLL" ? "Ask a question…" : kind === "QUESTION" ? "Ask your people something…" : "What's your soft-life moment today?"} />
      {kind === "POLL" ? (
        <div className="space-y-2">
          {options.map((o, i) => (
            <Input key={i} aria-label={`Option ${i + 1}`} maxLength={60} value={o} onChange={(e) => setOptions((list) => list.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`Option ${i + 1}`} />
          ))}
          {options.length < 4 ? (
            <Button size="sm" variant="ghost" onClick={() => setOptions((l) => [...l, ""])}>
              + Add option
            </Button>
          ) : null}
        </div>
      ) : null}
      {file ? (
        <p className="flex items-center gap-2 text-sm text-plum">
          <Camera className="size-4" /> {file.name}
          <button onClick={() => setFile(null)} aria-label="Remove file">
            <X className="size-4" />
          </button>
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant={kind === "POLL" ? "soft" : "ghost"} onClick={() => setKind(kind === "POLL" ? "TEXT" : "POLL")}>
          <Vote /> Poll
        </Button>
        <Button size="sm" variant={kind === "QUESTION" ? "soft" : "ghost"} onClick={() => setKind(kind === "QUESTION" ? "TEXT" : "QUESTION")}>
          <MessageCircle /> Question
        </Button>
        <Button size="sm" variant="ghost" onClick={() => fileRef.current?.click()}>
          <ImagePlus /> Photo/video
        </Button>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <NativeSelect aria-label="Who can see this" value={visibility} onChange={(e) => setVisibility(e.target.value as MomentVisibility)} className="h-9 w-40 text-sm">
          <option value="PUBLIC">Everyone</option>
          <option value="CONNECTIONS">Connections only</option>
          <option value="PRIVATE">Only me</option>
        </NativeSelect>
        <label className="flex items-center gap-2 text-sm text-plum">
          <Switch checked={isStory} onCheckedChange={setIsStory} aria-label="Share as a 24-hour story" /> Story
        </label>
        <Button size="sm" variant="accent" className="ml-auto" onClick={post} disabled={state.fetching || uploading || (!body.trim() && !file)}>
          {state.fetching || uploading ? <Loader2 className="animate-spin" /> : <Send />} Share
        </Button>
      </div>
    </Card>
  );
}

function Comments({ momentId }: { momentId: string }) {
  const [{ data }, refetch] = useQuery({ query: MomentCommentsQuery, variables: { id: momentId } });
  const [state, comment] = useMutation(CommentOnMomentMutation);
  const [, remove] = useMutation(DeleteCommentMutation);
  const [text, setText] = useState("");
  return (
    <div className="mt-3 space-y-2 border-t border-plum/8 pt-3">
      {data?.moment?.comments.map((c) => (
        <div key={c.id} className="flex gap-2 text-sm">
          <Avatar seed={c.author?.avatarSeed ?? c.id} name={c.author?.displayName ?? "?"} photoUrl={c.author?.photos[0]?.url} size={28} />
          <div className="rounded-2xl bg-cream px-3 py-2">
            <p className="text-xs font-bold text-plum">{c.author?.displayName}</p>
            <p className="text-plum">{c.body}</p>
          </div>
          {c.isMine ? (
            <button
              type="button"
              aria-label="Delete your comment"
              className="self-center text-plum-muted hover:text-danger"
              onClick={async () => {
                const res = await remove({ commentId: c.id });
                if (res.error) toast.error(errorMessage(res.error));
                else refetch({ requestPolicy: "network-only" });
              }}
            >
              <Trash2 className="size-3.5" />
            </button>
          ) : null}
        </div>
      ))}
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const res = await comment({ momentId, body: text });
          if (res.error) toast.error(errorMessage(res.error));
          else {
            setText("");
            refetch({ requestPolicy: "network-only" });
          }
        }}
      >
        <Input aria-label="Write a comment" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a comment…" className="h-10" />
        <Button type="submit" size="sm" variant="soft" disabled={!text.trim() || state.fetching}>
          Post
        </Button>
      </form>
    </div>
  );
}

function MomentCard({ m, onChanged }: { m: MomentFieldsFragment; onChanged: () => void }) {
  const [, react] = useMutation(ReactToMomentMutation);
  const [, vote] = useMutation(VoteInPollMutation);
  const [delState, del] = useMutation(DeleteMomentMutation);
  const [repState, report] = useMutation(ReportMomentMutation);
  const [showComments, setShowComments] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const totalVotes = (m.pollOptions ?? []).reduce((s, o) => s + o.votes, 0);
  const totalReactions = m.reactionCounts.reduce((s, r) => s + r.count, 0);

  return (
    <Card className="p-5">
      <div className="flex items-center gap-3">
        <Avatar seed={m.author?.avatarSeed ?? m.id} name={m.author?.displayName ?? "?"} photoUrl={m.author?.photos[0]?.url} size={42} verified={m.author?.isPhotoVerified} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            {m.author ? (
              <Link href={`/app/profile/${m.author.id}`} className="font-display font-bold text-plum hover:underline">
                {m.author.displayName}
              </Link>
            ) : null}
            <TrustBadges demo={m.author?.isDemo} />
          </p>
          <p className="text-xs text-plum-muted">
            {timeAgo(m.createdAt)} · {m.visibility === "PUBLIC" ? "Everyone" : m.visibility === "CONNECTIONS" ? "Connections" : "Only you"}
          </p>
        </div>
        {m.isMine ? (
          <Button size="icon-sm" variant="ghost" aria-label="Delete moment" onClick={() => setConfirmDelete(true)}>
            <Trash2 />
          </Button>
        ) : (
          <Button size="icon-sm" variant="ghost" aria-label="Report moment" onClick={() => setReporting(true)}>
            <Flag />
          </Button>
        )}
      </div>
      {m.body ? <p className={cn("mt-3 whitespace-pre-wrap text-plum", m.kind === "QUESTION" && "font-display text-lg font-semibold")}>{m.body}</p> : null}
      {m.mediaUrl ? (
        m.kind === "VIDEO" ? (
          <video src={m.mediaUrl} controls className="mt-3 max-h-96 w-full rounded-2xl bg-plum" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- signed private media URL
          <img src={m.mediaUrl} alt={m.body ?? "Moment photo"} className="mt-3 max-h-[28rem] w-full rounded-2xl object-cover" loading="lazy" />
        )
      ) : null}
      {m.pollOptions ? (
        <div className="mt-3 space-y-2">
          {m.pollOptions.map((o) => {
            const pct = totalVotes ? Math.round((o.votes / totalVotes) * 100) : 0;
            const mine = m.myVote === o.index;
            return (
              <button
                key={o.index}
                onClick={async () => {
                  const res = await vote({ momentId: m.id, optionIndex: o.index });
                  if (res.error) toast.error(errorMessage(res.error));
                }}
                className={cn("relative w-full overflow-hidden rounded-xl border px-3 py-2.5 text-left text-sm font-semibold", mine ? "border-accent-strong text-accent-ink" : "border-plum/10 text-plum")}
              >
                {m.myVote !== null && m.myVote !== undefined ? <span className="absolute inset-y-0 left-0 bg-accent-soft" style={{ width: `${pct}%` }} aria-hidden /> : null}
                <span className="relative flex justify-between">
                  {o.label} {m.myVote !== null && m.myVote !== undefined ? <span>{pct}%</span> : null}
                </span>
              </button>
            );
          })}
          <p className="text-xs text-plum-muted">{totalVotes} votes</p>
        </div>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-1">
        {REACTIONS.map((r) => {
          const count = m.reactionCounts.find((c) => c.reaction === r.value)?.count ?? 0;
          const mine = m.myReaction === r.value;
          return (
            <button
              key={r.value}
              aria-label={`${r.label}${count ? ` (${count})` : ""}`}
              aria-pressed={mine}
              onClick={async () => {
                const res = await react({ momentId: m.id, reaction: mine ? null : r.value });
                if (res.error) toast.error(errorMessage(res.error));
              }}
              className={cn("flex items-center gap-1 rounded-full px-2.5 py-1 text-sm transition", mine ? "bg-accent-soft" : "hover:bg-plum/5")}
            >
              <r.icon className={cn("size-4", r.color)} aria-hidden />
              {count ? <span className="text-xs font-semibold text-plum">{count}</span> : null}
            </button>
          );
        })}
        <button onClick={() => setShowComments((s) => !s)} className="ml-auto flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold text-plum-muted hover:bg-plum/5" aria-expanded={showComments}>
          <MessageCircle className="size-4" /> {m.commentCount}
        </button>
        <span className="sr-only">{totalReactions} reactions</span>
      </div>
      {showComments ? <Comments momentId={m.id} /> : null}
      <ReportDialog
        open={reporting}
        onOpenChange={setReporting}
        title="Report moment"
        busy={repState.fetching}
        onSubmit={async (reason, details) => {
          const res = await report({ momentId: m.id, reason, details: details || null });
          if (res.error) toast.error(errorMessage(res.error));
          else toast.success("Thanks. Our team will review it.");
          setReporting(false);
        }}
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this moment?"
        description="It will be removed for everyone."
        confirmLabel="Delete"
        busy={delState.fetching}
        onConfirm={async () => {
          await del({ momentId: m.id });
          setConfirmDelete(false);
          onChanged();
        }}
      />
    </Card>
  );
}

export default function MomentsPage() {
  const [scope, setScope] = useState<MomentScope>("EVERYONE");
  const [after, setAfter] = useState<string | null>(null);
  const [{ data, fetching, error }, refetch] = useQuery({ query: MomentsQuery, variables: { scope, after } });
  const reload = () => {
    setAfter(null);
    refetch({ requestPolicy: "network-only" });
  };

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={reload} />;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader eyebrow="Moments" title="What's happening" description="Share photos, polls and questions with everyone, or just your connections." />
      {data?.stories.length ? (
        <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-none" aria-label="Stories">
          {data.stories.map((s) => (
            <div key={s.id} className="w-24 shrink-0 text-center">
              <div className="rounded-full bg-accent-gradient p-0.5">
                <Avatar seed={s.author?.avatarSeed ?? s.id} name={s.author?.displayName ?? "?"} photoUrl={s.author?.photos[0]?.url} size={64} className="rounded-full border-2 border-cream" />
              </div>
              <p className="mt-1 truncate text-xs font-semibold text-plum">{s.author?.displayName}</p>
              <p className="line-clamp-2 text-[11px] text-plum-muted">{s.body}</p>
            </div>
          ))}
        </div>
      ) : null}
      <Composer onPosted={reload} />
      <Tabs value={scope} onValueChange={(v) => { setScope(v as MomentScope); setAfter(null); }}>
        <TabsList>
          <TabsTrigger value="EVERYONE">Everyone</TabsTrigger>
          <TabsTrigger value="CONNECTIONS">Connections</TabsTrigger>
          <TabsTrigger value="MINE">Mine</TabsTrigger>
        </TabsList>
      </Tabs>
      {fetching && !data ? (
        Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-48" />)
      ) : data?.moments.nodes.length ? (
        <>
          {data.moments.nodes.map((m) => (
            <MomentCard key={m.id} m={m} onChanged={reload} />
          ))}
          {data.moments.pageInfo.hasNextPage ? (
            <Button variant="outline" className="w-full" onClick={() => setAfter(data.moments.pageInfo.endCursor ?? null)}>
              Load more
            </Button>
          ) : null}
        </>
      ) : (
        <EmptyState icon={<Heart />} title="Nothing here yet" body="Share the first moment!" />
      )}
    </div>
  );
}
