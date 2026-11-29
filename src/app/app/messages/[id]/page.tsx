"use client";

import { ArrowLeft, Check, CheckCheck, Flag, Loader2, Lock, Send, ShieldAlert, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useClient, useMutation, useQuery, useSubscription } from "urql";
import { ReportDialog } from "@/components/app/common";
import { useShell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/profile-art";
import { ConfirmDialog, ErrorNotice, Skeleton, Textarea } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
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

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "short" });
}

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
    const seen = new Set<string>();
    const out: MessageFieldsFragment[] = [];
    for (const m of [...older, ...[...(data?.messages.nodes ?? [])].reverse(), ...live]) {
      if (seen.has(m.id)) continue;
      seen.add(m.id);
      out.push(deletedIds.includes(m.id) ? { ...m, deleted: true, body: null } : m);
    }
    return out;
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
    setLive((list) => (list.some((m) => m.id === msg.id) ? list : [...list, msg]));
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

  async function submit() {
    const body = draft.trim();
    if (!body) return;
    const clientId = randomId("m");
    setDraft("");
    const res = await send({ input: { conversationId: id, body, kind: "TEXT", clientId } });
    if (res.error) {
      setDraft(body);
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
  const headerLink = c.matchId ? `/app/matches/${c.matchId}` : c.activityId ? `/app/activities/${c.activityId}` : null;

  return (
    <div className="-mx-4 -mt-6 flex h-[calc(100dvh-4rem-5rem)] flex-col sm:-mx-6 lg:h-[calc(100dvh-4rem)]" data-mode={c.matchMode ?? undefined}>
      <div className="flex items-center gap-3 border-b border-ink/8 theme-ivory px-4 py-3 backdrop-blur sm:px-6">
        <Button asChild variant="ghost" size="icon-sm" aria-label="Back to conversations">
          <Link href="/app/messages">
            <ArrowLeft />
          </Link>
        </Button>
        {other ? <Avatar seed={other.avatarSeed} name={other.displayName} photoUrl={other.photos[0]?.url} size={40} verified={other.isPhotoVerified} /> : null}
        <div className="min-w-0 flex-1">
          {headerLink ? (
            <Link href={headerLink} className="block truncate font-display font-bold text-ink hover:underline">
              {c.title}
            </Link>
          ) : (
            <p className="truncate font-display font-bold text-ink">{c.title}</p>
          )}
          <p className="truncate text-xs text-ink-muted">
            {typingName ? <span className="font-semibold text-accent-ink">{typingName} is typing…</span> : c.kind === "MATCH" ? (other?.lastActiveLabel ?? (c.matchMode === "DATING" ? "Dating match" : "Friend")) : `${c.members.length} members`}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6" aria-live="polite" aria-relevant="additions">
        {olderCursor ? (
          <div className="mb-4 text-center">
            <Button size="sm" variant="outline" onClick={loadOlder} disabled={loadingOlder}>
              {loadingOlder ? <Loader2 className="animate-spin" /> : null} Load earlier messages
            </Button>
          </div>
        ) : (
          <p className="mx-auto mb-6 flex max-w-sm items-center justify-center gap-1.5 text-center text-xs text-ink-muted">
            <Lock className="size-3.5" /> Only members of this conversation can read it. Never share financial details.
          </p>
        )}
        {grouped.map((g) => (
          <div key={g.day} className="space-y-2">
            <p className="py-2 text-center text-xs font-semibold text-ink-muted">{g.day}</p>
            {g.items.map((m) => {
              if (m.kind === "SYSTEM" || m.kind === "CHALLENGE") {
                return (
                  <p key={m.id} className="mx-auto max-w-md rounded-2xl bg-ink/5 px-4 py-2 text-center text-xs text-ink-muted">
                    {m.body}
                  </p>
                );
              }
              return (
                <div key={m.id} className={cn("group flex items-end gap-2", m.isMine ? "flex-row-reverse" : "")}>
                  {!m.isMine && c.kind !== "MATCH" ? <Avatar seed={m.sender?.avatarSeed ?? m.senderId} name={m.sender?.displayName ?? "?"} photoUrl={m.sender?.photos[0]?.url} size={28} /> : null}
                  <div className={cn("max-w-[78%] space-y-1", m.isMine ? "items-end" : "items-start")}>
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
                      {!m.isMine && c.kind !== "MATCH" && !m.deleted ? <p className="mb-0.5 text-xs font-bold text-accent-ink">{m.sender?.displayName}</p> : null}
                      {m.deleted ? (
                        "Message deleted"
                      ) : m.kind === "GIFT" ? (
                        <span className="flex items-center gap-2 font-semibold">
                          <span aria-hidden className="text-3xl leading-none">{m.gift?.emoji ?? "🎁"}</span> {m.isMine ? "You sent" : "Sent you"} {m.gift?.name ?? "a gift"}
                          {m.body ? <span className="font-normal">: “{m.body}”</span> : null}
                        </span>
                      ) : m.mediaUrl && m.kind === "IMAGE" ? (
                        // eslint-disable-next-line @next/next/no-img-element -- signed private media URL
                        <img src={m.mediaUrl} alt="Shared photo" className="max-h-72 rounded-xl" />
                      ) : m.mediaUrl && m.kind === "VOICE" ? (
                        <audio controls src={m.mediaUrl} className="max-w-full" />
                      ) : (
                        <span className="whitespace-pre-wrap break-words">{m.body}</span>
                      )}
                    </div>
                    <div className={cn("flex items-center gap-1.5 px-1 text-[11px] text-ink-muted", m.isMine ? "justify-end" : "")}>
                      <time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" })}</time>
                      {m.isMine && !m.deleted ? m.readByOthers ? <CheckCheck className="size-3.5 text-accent-ink" aria-label="Read" /> : <Check className="size-3.5" aria-label="Sent" /> : null}
                      {!m.deleted ? (
                        m.isMine ? (
                          <button className="opacity-0 transition group-hover:opacity-100 focus:opacity-100" onClick={() => setToDelete(m.id)} aria-label="Delete message">
                            <Trash2 className="size-3.5" />
                          </button>
                        ) : (
                          <button className="opacity-0 transition group-hover:opacity-100 focus:opacity-100" onClick={() => setToReport(m.id)} aria-label="Report message">
                            <Flag className="size-3.5" />
                          </button>
                        )
                      ) : null}
                    </div>
                  </div>
                </div>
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
        {c.canSend ? (
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <Textarea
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
            <Button type="submit" variant="accent" size="icon" className="size-12" disabled={!draft.trim() || sendState.fetching} aria-label="Send">
              {sendState.fetching ? <Loader2 className="animate-spin" /> : <Send />}
            </Button>
          </form>
        ) : (
          <p className="text-center text-sm text-ink-muted">{c.closed ? "This conversation has ended." : "You can't send messages here right now."}</p>
        )}
      </div>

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
