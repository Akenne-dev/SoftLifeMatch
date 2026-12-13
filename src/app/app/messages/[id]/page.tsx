"use client";

import { ArrowLeft, ArrowRight, Check, CheckCheck, Flag, Loader2, Lock, Crown, Pencil, Reply, Send, ShieldAlert, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useClient, useMutation, useQuery, useSubscription } from "urql";
import { ReportDialog, VerifiedTick } from "@/components/app/common";
import { useShell } from "@/components/app/shell";
import { SwipeToReply } from "@/components/app/swipe-reply";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/profile-art";
import { ConfirmDialog, ErrorNotice, Skeleton, Textarea } from "@/components/ui/primitives";
import { SoftCashSender } from "@/components/app/softcash-sender";
import { TwoTruthsPanel } from "@/components/app/two-truths";
import { GiftBurst, type Burst } from "@/components/app/gift-burst";
import { GiftPicker } from "@/components/app/gift-picker";
import { errorMessage } from "@/graphql/client";
import { EditMessageMutation } from "@/graphql/documents/connect";
import { SetSlowRevealMutation } from "@/graphql/documents/extras";
import {
  ConversationQuery,
  DeleteMessageMutation,
  MarkReadMutation,
  MessageReceivedSubscription,
  SendMessageMutation,
  SetTypingMutation,
  TypingStatusSubscription,
} from "@/graphql/documents/connect";
import { ReportMessageMutation } from "@/graphql/documents/trust";
import type { MessageFieldsFragment } from "@/graphql/generated/graphql";
import { cn, randomId } from "@/lib/utils";
import { sized } from "@/lib/media";

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "short" });
}

/** Marks the person who created the activity, beside their name in the group chat. */
function AdminTag({ onDark }: { onDark?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide", onDark ? "bg-coral text-plum" : "bg-ink text-canvas")}>
      <Crown className="size-3" /> Admin
    </span>
  );
}

const ACTION = "grid size-7 place-items-center rounded-full transition hover:bg-ink/10 focus:opacity-100 [@media(hover:hover)]:opacity-60 [@media(hover:hover)]:group-hover:opacity-100";

export default function ConversationPage() {
  const { id } = useParams<{ id: string }>();
  const client = useClient();
  const { refresh: refreshShell } = useShell();
  const [{ data, fetching, error }, refetch] = useQuery({ query: ConversationQuery, variables: { id }, requestPolicy: "network-only" });
  const [sendState, send] = useMutation(SendMessageMutation);
  const [, markRead] = useMutation(MarkReadMutation);
  const [, setTyping] = useMutation(SetTypingMutation);
  const [delState, deleteMessage] = useMutation(DeleteMessageMutation);
  const [reportState, reportMessage] = useMutation(ReportMessageMutation);
  const [older, setOlder] = useState<MessageFieldsFragment[]>([]);
  const [live, setLive] = useState<MessageFieldsFragment[]>([]);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [olderCursorChoice, setOlderCursor] = useState<string | null | undefined>(undefined);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draft, setDraft] = useState("");
  const [typingName, setTypingName] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [toReport, setToReport] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastTypingSent = useRef(0);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Older pages + the latest page + live (subscription/sent) messages, de-duplicated during render.
  const messages = useMemo(() => {
    const byId = new Map<string, MessageFieldsFragment>();
    for (const m of [...older, ...[...(data?.messages.nodes ?? [])].reverse(), ...live]) {
      const seen = byId.get(m.id);
      if (!seen || (m.editedAt ?? "") > (seen.editedAt ?? "")) byId.set(m.id, m);
    }
    return [...byId.values()].map((m) => (deletedIds.includes(m.id) ? { ...m, deleted: true, body: null } : m));
  }, [older, data, live, deletedIds]);
  const olderCursor = olderCursorChoice !== undefined ? olderCursorChoice : data?.messages.pageInfo.hasNextPage ? (data.messages.pageInfo.endCursor ?? null) : null;

  // The shell hands out a new refresh function on every render. Holding it in a ref
  // stops "mark as read" from running again each time the shell updates, forever.
  const refreshRef = useRef(refreshShell);
  useEffect(() => {
    refreshRef.current = refreshShell;
  });
  const read = useCallback(() => {
    void markRead({ conversationId: id }).then(() => refreshRef.current());
  }, [id, markRead]);

  const openedConversation = data?.conversation?.id;
  useEffect(() => {
    if (openedConversation) read();
  }, [openedConversation, read]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, typingName]);

  useSubscription({ query: MessageReceivedSubscription, variables: { conversationId: id }, pause: !data?.conversation }, (_p, event) => {
    const msg = event.messageReceived;
    // Replaces an earlier copy, so edits show straight away.
    setLive((list) => [...list.filter((m) => m.id !== msg.id), msg]);
    if (!msg.isMine) {
      setTypingName(null);
      read();
    }
    return event;
  });

  useSubscription({ query: TypingStatusSubscription, variables: { conversationId: id }, pause: !data?.conversation }, (_p, event) => {
    const t = event.typingStatus;
    if (typingTimer.current) clearTimeout(typingTimer.current);
    if (t.typing) {
      setTypingName(t.profile?.displayName ?? "Someone");
      typingTimer.current = setTimeout(() => setTypingName(null), 5000);
    } else setTypingName(null);
    return event;
  });

  const grouped = useMemo(() => {
    const out: { day: string; items: MessageFieldsFragment[] }[] = [];
    for (const m of messages) {
      const day = dayLabel(m.createdAt);
      const last = out[out.length - 1];
      if (last && last.day === day) last.items.push(m);
      else out.push({ day, items: [m] });
    }
    return out;
  }, [messages]);

  async function loadOlder() {
    if (!olderCursor) return;
    setLoadingOlder(true);
    const res = await client.query(ConversationQuery, { id, before: olderCursor }, { requestPolicy: "network-only" }).toPromise();
    setLoadingOlder(false);
    if (res.data) {
      setOlder((list) => [...[...res.data!.messages.nodes].reverse(), ...list]);
      setOlderCursor(res.data.messages.pageInfo.hasNextPage ? (res.data.messages.pageInfo.endCursor ?? null) : null);
    }
  }

  function onDraftChange(v: string) {
    setDraft(v);
    if (Date.now() - lastTypingSent.current > 3000 && v.trim()) {
      lastTypingSent.current = Date.now();
      void setTyping({ conversationId: id, typing: true });
    }
  }

  const [editing, setEditing] = useState<string | null>(null);
  const [, editMessage] = useMutation(EditMessageMutation);
  const [gifting, setGifting] = useState(false);
  const [dashing, setDashing] = useState(false);
  const [spraying, setSpraying] = useState(false);
  const [, setSlowReveal] = useMutation(SetSlowRevealMutation);
  const [replyTo, setReplyTo] = useState<MessageFieldsFragment | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  function startReply(m: MessageFieldsFragment) {
    setEditing(null);
    setReplyTo(m);
    document.getElementById("message-box")?.focus();
  }

  /** Jumps to the original message and lights it up for a moment. */
  function showOriginal(messageId: string) {
    const el = document.getElementById(`msg-${messageId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlash(messageId);
    setTimeout(() => setFlash(null), 1400);
  }

  function startEditing(m: MessageFieldsFragment) {
    setReplyTo(null);
    setEditing(m.id);
    setDraft(m.body ?? "");
    document.getElementById("message-box")?.focus();
  }

  function stopEditing() {
    setEditing(null);
    setDraft("");
  }

  // A gift pops up for two seconds: as it arrives, or the first time you open a chat holding a recent one.
  const [burst, setBurst] = useState<Burst | null>(null);
  const endBurst = useCallback(() => setBurst(null), []);
  const latestGift = [...messages].reverse().find((m) => m.kind === "GIFT" && !m.deleted);
  useEffect(() => {
    if (!latestGift) return;
    const timer = setTimeout(() => {
      const key = `slm-gift-seen:${latestGift.id}`;
      const recent = Date.now() - new Date(latestGift.createdAt).getTime() < 24 * 60 * 60_000;
      try {
        if (window.localStorage.getItem(key)) return;
        window.localStorage.setItem(key, "1");
      } catch {
        return; // Private browsing can refuse storage; then the animation is skipped.
      }
      if (!recent) return;
      const name = latestGift.gift?.name ?? "a gift";
      setBurst({ id: latestGift.id, emoji: latestGift.gift?.emoji ?? "🎁", title: latestGift.isMine ? `You sent ${name}` : `${latestGift.sender?.displayName ?? "Someone"} sent you ${name}` });
    }, 0);
    return () => clearTimeout(timer);
    // Only a different gift should start a new celebration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestGift?.id]);

  async function submit() {
    const body = draft.trim();
    if (!body) return;
    if (editing) {
      const res = await editMessage({ messageId: editing, body });
      if (res.error) return void toast.error(errorMessage(res.error));
      const changed = res.data!.editMessage;
      setLive((list) => [...list.filter((m) => m.id !== changed.id), changed]);
      stopEditing();
      return;
    }
    const clientId = randomId("m");
    setDraft("");
    const replying = replyTo;
    setReplyTo(null);
    const res = await send({ input: { conversationId: id, body, kind: "TEXT", clientId, replyToId: replying?.id ?? null } });
    if (res.error) {
      setDraft(body);
      setReplyTo(replying);
      toast.error(errorMessage(res.error));
      return;
    }
    const msg = res.data!.sendMessage;
    setLive((list) => (list.some((m) => m.id === msg.id) ? list : [...list, msg]));
    lastTypingSent.current = 0;
  }

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (fetching && !data) return <Skeleton className="h-[70vh]" />;
  const c = data?.conversation;
  if (!c) return <ErrorNotice message="This conversation isn't available." />;
  const other = c.otherProfile;
  const host = c.kind === "ACTIVITY" && c.hostId ? c.members.find((m) => m.userId === c.hostId && !m.isMe)?.profile : null;
  const headerLink = c.matchId && other ? `/app/profile/${other.id}` : c.matchId ? `/app/matches/${c.matchId}` : c.activityId ? `/app/activities/${c.activityId}` : null;

  return (
    <div className="-mx-4 -mb-20 -mt-6 flex h-[calc(100dvh-var(--header-h,3.5rem)-var(--nav-h,3rem))] flex-col sm:-mx-6 lg:-mb-12" data-mode={c.matchMode ?? undefined}>
      <div className="flex items-center gap-3 border-b border-ink/8 theme-ivory px-4 py-3 backdrop-blur sm:px-6">
        <Button asChild variant="ghost" size="icon-sm" aria-label="Back to conversations">
          <Link href="/app/messages">
            <ArrowLeft />
          </Link>
        </Button>
        {other ? (
          <span className="inline-block overflow-hidden rounded-full" style={c.slowReveal ? { filter: `blur(${Math.round(10 * (1 - c.revealProgress))}px)`, transition: "filter 1s" } : undefined}>
            <Avatar seed={other.avatarSeed} name={other.displayName} photoUrl={other.photos[0]?.url} size={40} verified={other.isPhotoVerified} href={`/app/profile/${other.id}`} />
          </span>
        ) : null}
        <div className="min-w-0 flex-1">
          {headerLink ? (
            <Link href={headerLink} className="block truncate font-display font-bold text-ink hover:underline">
              {c.title} <VerifiedTick verified={other?.isPhotoVerified} />
            </Link>
          ) : (
            <p className="truncate font-display font-bold text-ink">{c.title} <VerifiedTick verified={other?.isPhotoVerified} /></p>
          )}
          <p className="truncate text-xs text-ink-muted">
            {typingName ? <span className="font-semibold text-accent-ink">{typingName} is typing…</span> : c.kind === "MATCH" ? (other?.lastActiveLabel ?? (c.matchMode === "DATING" ? "Dating match" : "Friend")) : `${c.members.length} members`}
          </p>
        </div>
        {c.kind === "MATCH" && c.matchId ? (
          <Button
            type="button"
            size="sm"
            variant={c.slowReveal ? "accent" : "ghost"}
            aria-pressed={c.slowReveal}
            title="Photos start blurred and clear up as you two chat"
            onClick={async () => {
              const res = await setSlowReveal({ matchId: c.matchId!, enabled: !c.slowReveal });
              if (res.error) toast.error(errorMessage(res.error));
              else {
                toast.success(!c.slowReveal ? "Slow reveal on: photos clear up as you chat 🫧" : "Slow reveal off");
                refetch({ requestPolicy: "network-only" });
              }
            }}
          >
            🫧 {c.slowReveal ? `${Math.round(c.revealProgress * 100)}% clear` : "Slow reveal"}
          </Button>
        ) : null}
        {host ? (
          <Button type="button" size="sm" variant="soft" onClick={() => setSpraying(true)}>
            <span aria-hidden>🎉</span> Spray host
          </Button>
        ) : null}
      </div>

      {c.kind === "MATCH" && c.canSend ? <TwoTruthsPanel game={c.twoTruths ?? null} conversationId={c.id} onChanged={() => refetch({ requestPolicy: "network-only" })} /> : null}

      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6" aria-live="polite" aria-relevant="additions">
        {olderCursor ? (
          <div className="mb-4 text-center">
            <Button size="sm" variant="outline" onClick={loadOlder} disabled={loadingOlder}>
              {loadingOlder ? <Loader2 className="animate-spin" /> : null} Load earlier messages
            </Button>
          </div>
        ) : (
          <p className="mx-auto mb-6 flex max-w-sm items-center justify-center gap-1.5 text-center text-xs text-ink-muted">
            <Lock className="size-3.5" /> Only members of this conversation can read it.
          </p>
        )}
        {grouped.map((g) => (
          <div key={g.day} className="space-y-2">
            <p className="py-2 text-center text-xs font-semibold text-ink-muted">{g.day}</p>
            {g.items.map((m) => {
              if (m.kind === "CHALLENGE" && c.matchId) {
                return (
                  <Link key={m.id} href={`/app/matches/${c.matchId}#challenges`} className="theme-ivory mx-auto block max-w-md rounded-2xl px-4 py-3 text-center text-sm font-semibold text-ink transition hover:-translate-y-0.5">
                    {m.body}
                    <span className="mt-1 flex items-center justify-center gap-1 text-accent-ink">
                      Open the challenge <ArrowRight className="size-4" />
                    </span>
                  </Link>
                );
              }
              if (m.kind === "SYSTEM" || m.kind === "CHALLENGE") {
                return (
                  <p key={m.id} className="mx-auto max-w-md rounded-2xl bg-ink/5 px-4 py-2 text-center text-xs text-ink-muted">
                    {m.body}
                  </p>
                );
              }
              return (
                <SwipeToReply key={m.id} onReply={() => startReply(m)} disabled={m.deleted || !c.canSend}>
                <div id={`msg-${m.id}`} className={cn("group flex items-end gap-2 rounded-2xl transition-colors duration-500", m.isMine ? "flex-row-reverse" : "", flash === m.id && "bg-accent-soft/60")}>
                  {!m.isMine && c.kind !== "MATCH" ? <Avatar seed={m.sender?.avatarSeed ?? m.senderId} name={m.sender?.displayName ?? "?"} photoUrl={m.sender?.photos[0]?.url} size={28} href={`/app/profile/${m.senderId}`} /> : null}
                  <div className={cn("min-w-0 max-w-[78%] space-y-1 wrap-anywhere", m.isMine ? "items-end" : "items-start")}>
                    {m.safetyTip ? (
                      <p className="flex items-start gap-1.5 rounded-xl bg-notice px-3 py-2 text-xs text-notice-ink">
                        <ShieldAlert className="mt-0.5 size-3.5 shrink-0" /> {m.safetyTip}
                      </p>
                    ) : null}
                    <div
                      className={cn(
                        "rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed",
                        m.deleted ? "italic text-ink-muted ring-1 ring-ink/10" : m.isMine ? "rounded-br-md bg-panel text-cream" : "rounded-bl-md theme-ivory text-ink shadow-soft",
                        m.kind === "GIFT" && !m.deleted && "bg-accent-soft text-accent-ink",
                      )}
                    >
                      {!m.isMine && c.kind !== "MATCH" && !m.deleted ? (
                        <p className="mb-0.5 flex flex-wrap items-center gap-1.5 text-xs font-bold text-accent-ink">
                          <Link href={`/app/profile/${m.senderId}`} className="hover:underline">{m.sender?.displayName}</Link>
                          <VerifiedTick verified={m.sender?.isPhotoVerified} className="-ml-0.5" />
                          {c.hostId && m.senderId === c.hostId ? <AdminTag /> : null}
                        </p>
                      ) : null}
                      {m.isMine && c.hostId === m.senderId && !m.deleted ? (
                        <p className="mb-0.5 flex justify-end">
                          <AdminTag onDark />
                        </p>
                      ) : null}
                      {m.replyTo && !m.deleted ? (
                        <button
                          type="button"
                          onClick={() => showOriginal(m.replyTo!.id)}
                          className={cn("mb-1.5 block w-full min-w-0 rounded-lg border-l-4 px-2.5 py-1.5 text-left text-xs", m.isMine ? "border-cream/70 bg-cream/15 text-cream" : "border-accent-ink bg-ink/5 text-ink")}
                        >
                          <span className="block font-bold">{m.replyTo.senderName}</span>
                          <span className={cn("line-clamp-2", m.replyTo.deleted && "italic")}>{m.replyTo.preview}</span>
                        </button>
                      ) : null}
                      {m.deleted ? (
                        "Message deleted"
                      ) : m.kind === "GIFT" ? (
                        <span className="flex items-center gap-2 font-semibold">
                          <span aria-hidden className="shrink-0 text-3xl leading-none">{m.gift?.emoji ?? "🎁"}</span>
                          {/* One block of text, so the sentence wraps normally instead of splitting into columns. */}
                          <span className="min-w-0">
                            {m.isMine ? "You sent" : "Sent you"} {m.gift?.name ?? "a gift"}
                            {m.body ? <span className="font-normal">: “{m.body}”</span> : null}
                          </span>
                        </span>
                      ) : m.mediaUrl && m.kind === "IMAGE" ? (
                        // eslint-disable-next-line @next/next/no-img-element -- signed private media URL
                        <img src={sized(m.mediaUrl, 320)} alt="Shared photo" loading="lazy" decoding="async" className="max-h-72 rounded-xl" />
                      ) : m.mediaUrl && m.kind === "VOICE" ? (
                        <audio controls src={m.mediaUrl} className="max-w-full" />
                      ) : (
                        <span className="whitespace-pre-wrap break-words">{m.body}</span>
                      )}
                    </div>
                    <div className={cn("flex items-center gap-1.5 px-1 text-[11px] text-ink-muted", m.isMine ? "justify-end" : "")}>
                      <time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" })}</time>
                      {m.edited && !m.deleted ? <span className="font-semibold italic">edited</span> : null}
                      {m.isMine && !m.deleted ? m.readByOthers ? <CheckCheck className="size-3.5 text-accent-ink" aria-label="Read" /> : <Check className="size-3.5" aria-label="Sent" /> : null}
                      {!m.deleted ? (
                        // Always visible on touch screens; on a computer they appear on hover.
                        m.isMine ? (
                          <span className="flex items-center gap-0.5">
                            {c.canSend ? (
                              <button className={ACTION} onClick={() => startReply(m)} aria-label="Reply to message">
                                <Reply className="size-3.5" />
                              </button>
                            ) : null}
                            {m.kind === "TEXT" && c.canSend ? (
                              <button className={ACTION} onClick={() => startEditing(m)} aria-label="Edit message">
                                <Pencil className="size-3.5" />
                              </button>
                            ) : null}
                            <button className={ACTION} onClick={() => setToDelete(m.id)} aria-label="Delete message">
                              <Trash2 className="size-3.5" />
                            </button>
                          </span>
                        ) : (
                          <span className="flex items-center gap-0.5">
                            {c.canSend ? (
                              <button className={ACTION} onClick={() => startReply(m)} aria-label="Reply to message">
                                <Reply className="size-3.5" />
                              </button>
                            ) : null}
                            <button className={ACTION} onClick={() => setToReport(m.id)} aria-label="Report message">
                              <Flag className="size-3.5" />
                            </button>
                          </span>
                        )
                      ) : null}
                    </div>
                  </div>
                </div>
                </SwipeToReply>
              );
            })}
          </div>
        ))}
        {typingName ? (
          <div className="mt-2 flex w-16 gap-1 rounded-2xl rounded-bl-md theme-ivory px-3 py-3 shadow-soft" aria-label={`${typingName} is typing`}>
            {[0, 1, 2].map((i) => (
              <span key={i} className="size-1.5 animate-bounce rounded-full bg-ink/40" style={{ animationDelay: `${i * 0.15}s` }} />
            ))}
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-ink/8 theme-ivory px-4 py-3 backdrop-blur sm:px-6">
        {editing ? (
          <p className="mb-2 flex items-center justify-between gap-2 text-sm font-semibold text-ink">
            <span className="flex items-center gap-1.5">
              <Pencil className="size-4" /> Editing your message
            </span>
            <Button size="sm" variant="ghost" onClick={stopEditing}>
              <X /> Cancel
            </Button>
          </p>
        ) : null}
        {replyTo && c.canSend ? (
          <div className="mb-2 flex items-start gap-2 rounded-xl border-l-4 border-accent-ink bg-ink/5 px-3 py-2 text-sm">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-xs font-bold text-accent-ink">
                <Reply className="size-3.5" /> Replying to {replyTo.isMine ? "yourself" : (replyTo.sender?.displayName ?? "this message")}
              </p>
              <p className="line-clamp-2 text-ink-muted wrap-anywhere">{replyTo.kind === "IMAGE" ? "Photo" : replyTo.kind === "VOICE" ? "Voice message" : replyTo.kind === "GIFT" ? "A gift" : replyTo.body}</p>
            </div>
            <Button type="button" size="icon-sm" variant="ghost" onClick={() => setReplyTo(null)} aria-label="Cancel reply">
              <X />
            </Button>
          </div>
        ) : null}
        {c.canSend ? (
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            {c.kind === "MATCH" && other ? (
              <>
                <Button type="button" variant="soft" size="icon" className="size-12 text-2xl" onClick={() => setGifting(true)} aria-label="Send a gift">
                  <span aria-hidden>🎁</span>
                </Button>
                <Button type="button" variant="soft" size="icon" className="size-12 text-2xl" onClick={() => setDashing(true)} aria-label="Dash SoftCash">
                  <span aria-hidden>💸</span>
                </Button>
              </>
            ) : null}
            <Textarea
              id="message-box"
              aria-label="Message"
              rows={1}
              maxLength={2000}
              value={draft}
              onChange={(e) => onDraftChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void submit();
                }
              }}
              placeholder="Write a message…"
              className="min-h-12 resize-none"
            />
            <Button type="submit" variant="accent" size="icon" className="size-12" disabled={!draft.trim() || sendState.fetching} aria-label={editing ? "Save changes" : "Send"}>
              {sendState.fetching ? <Loader2 className="animate-spin" /> : <Send />}
            </Button>
          </form>
        ) : (
          <p className="text-center text-sm text-ink-muted">{c.closed ? "This conversation has ended." : "You can't send messages here right now."}</p>
        )}
      </div>

      {host ? <SoftCashSender open={spraying} onOpenChange={setSpraying} recipient={{ id: host.id, name: host.displayName }} defaultStyle="SPRAY" title={`Spray ${host.displayName} for organising this! 🎉`} /> : null}
      {c.kind === "MATCH" && other ? <SoftCashSender open={dashing} onOpenChange={setDashing} recipient={{ id: other.id, name: other.displayName }} mode={c.matchMode ?? null} /> : null}
      {c.kind === "MATCH" && other ? <GiftPicker open={gifting} onOpenChange={setGifting} recipient={{ id: other.id, name: other.displayName }} mode={c.matchMode ?? null} celebrate={false} /> : null}
      <GiftBurst burst={burst} onDone={endBurst} />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Delete this message?"
        description="It will be removed for everyone in the conversation."
        confirmLabel="Delete"
        busy={delState.fetching}
        onConfirm={async () => {
          if (!toDelete) return;
          const res = await deleteMessage({ messageId: toDelete });
          if (res.error) toast.error(errorMessage(res.error));
          else setDeletedIds((ids) => [...ids, toDelete]);
          setToDelete(null);
        }}
      />
      <ReportDialog
        open={Boolean(toReport)}
        onOpenChange={(o) => !o && setToReport(null)}
        title="Report message"
        busy={reportState.fetching}
        onSubmit={async (reason, details) => {
          if (!toReport) return;
          const res = await reportMessage({ messageId: toReport, reason, details: details || null });
          if (res.error) toast.error(errorMessage(res.error));
          else toast.success("Thanks. Our team will review it. You can also block this person from their profile.");
          setToReport(null);
        }}
      />
    </div>
  );
}
