"use client";

import { CalendarDays, Check, Clock, Flag, Loader2, MapPin, MessageCircle, ShieldCheck, Users, X } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { ReportDialog, VerifiedTick } from "@/components/app/common";
import { ActivityCoverEditor } from "@/components/app/activity-cover";
import { SoftCashSender } from "@/components/app/softcash-sender";
import { useShell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Icon, TONE_CLASSES } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/profile-art";
import { Badge, Card, ConfirmDialog, Dialog, DialogContent, EmptyState, ErrorNotice, Field, Input, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import {
  ActivityDetailQuery,
  ApproveRequestMutation,
  CancelActivityMutation,
  DeclineRequestMutation,
  LeaveActivityMutation,
  RequestToJoinMutation,
  WithdrawRequestMutation,
} from "@/graphql/documents/connect";
import { ReportActivityMutation } from "@/graphql/documents/trust";
import { cn, formatDateTime } from "@/lib/utils";
import { sized } from "@/lib/media";

const INTENTION = { FRIENDSHIP: "Friendship", DATING: "Dating", OPEN: "Open to both" } as const;

export default function ActivityDetailPage() {
  const { refresh, viewer } = useShell();
  const { id } = useParams<{ id: string }>();
  const [{ data, fetching, error }, refetch] = useQuery({ query: ActivityDetailQuery, variables: { id } });
  const [joinState, requestJoin] = useMutation(RequestToJoinMutation);
  const [, withdraw] = useMutation(WithdrawRequestMutation);
  const [approveState, approve] = useMutation(ApproveRequestMutation);
  const [, decline] = useMutation(DeclineRequestMutation);
  const [leaveState, leave] = useMutation(LeaveActivityMutation);
  const [cancelState, cancel] = useMutation(CancelActivityMutation);
  const [reportState, report] = useMutation(ReportActivityMutation);
  const [joinOpen, setJoinOpen] = useState(false);
  const [spraying, setSpraying] = useState(false);
  const [joinNote, setJoinNote] = useState("");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [reporting, setReporting] = useState(false);
  const reload = () => refetch({ requestPolicy: "network-only" });

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={reload} />;
  if (fetching && !data) return <Skeleton className="h-[60vh]" />;
  const a = data?.activity;
  if (!a) return <EmptyState icon={<CalendarDays />} title="Activity not available" body="It may have been removed or you may not have access." action={<Button asChild><Link href="/app/activities">All activities</Link></Button>} />;
  const tone = TONE_CLASSES[a.category.tone] ?? TONE_CLASSES.lavender;
  const live = a.status === "OPEN" || a.status === "FULL";

  async function run(p: Promise<{ error?: unknown }>, ok?: string) {
    const res = await p;
    if (res.error) toast.error(errorMessage(res.error as never));
    else {
      if (ok) toast.success(ok);
      reload();
      refresh();
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {a.imageUrl ? (
        <div className="overflow-hidden rounded-[var(--radius-panel)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- signed, private media URLs aren't compatible with the image optimiser */}
          <img src={sized(a.imageUrl, 960)} alt={`Cover picture for ${a.title}`} decoding="async" fetchPriority="high" className="aspect-[16/7] w-full object-cover" />
        </div>
      ) : null}
      {a.isHost || viewer.role !== "USER" ? <ActivityCoverEditor activityId={a.id} hasImage={Boolean(a.imageUrl)} onChanged={reload} /> : null}
      <div className={cn("relative overflow-hidden rounded-[var(--radius-panel)] p-6 sm:p-8", tone)}>
        <Icon name={a.category.icon} className="absolute -right-6 -top-6 size-40 opacity-15" />
        <div className="relative">
          <div className="flex flex-wrap gap-2">
            <Badge tone="plum">{a.category.name}</Badge>
            <Badge tone="neutral" className="bg-surface/80">{INTENTION[a.intention]}</Badge>
            {a.status !== "OPEN" ? <Badge tone={a.status === "FULL" ? "warning" : "danger"}>{a.status === "FULL" ? "Full" : a.status === "CANCELLED" ? "Cancelled" : a.status}</Badge> : null}
          </div>
          <h1 className="page-title mt-3">{a.title}</h1>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium text-ink">
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-4" /> {formatDateTime(a.startsAt)}
            </span>
            {a.endsAt ? (
              <span className="flex items-center gap-1.5">
                <Clock className="size-4" /> until {new Date(a.endsAt).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" })}
              </span>
            ) : null}
            <span className="flex items-center gap-1.5">
              <MapPin className="size-4" /> {a.areaLabel}, {a.city}
            </span>
          </div>
        </div>
      </div>

      {a.externalEvent ? (
        <Card className="p-4 text-sm">
          <p className="font-semibold text-ink">
            Going together to{" "}
            <Link href={`/app/events/${a.externalEvent.id}`} className="text-accent-ink underline">
              {a.externalEvent.title}
            </Link>
          </p>
          <p className="mt-1 text-ink-muted">This is a group plan by a SoftLifeMatch member. It isn&apos;t run by the event&apos;s organiser, and SoftLifeMatch doesn&apos;t sell tickets for it.</p>
        </Card>
      ) : null}

      {a.status === "CANCELLED" && a.cancelReason ? <ErrorNotice message={`Cancelled by the host: ${a.cancelReason}`} /> : null}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="font-display font-bold text-ink">About this activity</h2>
            <p className="mt-2 whitespace-pre-wrap leading-relaxed text-ink">{a.description}</p>
          </Card>

          {a.isHost && a.pendingRequests.length ? (
            <Card className="p-5">
              <h2 className="flex items-center gap-2 font-display font-bold text-ink">
                <span className="size-2.5 rounded-full bg-unread" aria-hidden /> Requests to join ({a.pendingRequests.length})
              </h2>
              <ul className="mt-3 space-y-3">
                {a.pendingRequests.map((r) =>
                  r.profile ? (
                    <li key={r.id} className="flex items-center gap-3 rounded-2xl bg-canvas p-3">
                      <Avatar seed={r.profile.avatarSeed} name={r.profile.displayName} photoUrl={r.profile.photos[0]?.url} size={44} verified={r.profile.isPhotoVerified} />
                      <div className="min-w-0 flex-1">
                        <Link href={`/app/profile/${r.profile.id}`} className="font-semibold text-ink hover:underline">
                          {r.profile.displayName}
                          {r.profile.age ? `, ${r.profile.age}` : ""} <VerifiedTick verified={r.profile.isPhotoVerified} />
                        </Link>
                        {r.message ? <p className="truncate text-sm text-ink-muted">“{r.message}”</p> : null}
                      </div>
                      <Button size="icon-sm" variant="outline" aria-label={`Decline ${r.profile.displayName}`} onClick={() => run(decline({ requestId: r.id }))}>
                        <X />
                      </Button>
                      <Button size="icon-sm" variant="accent" aria-label={`Approve ${r.profile.displayName}`} disabled={approveState.fetching || a.spotsLeft === 0} onClick={() => run(approve({ requestId: r.id }), `${r.profile!.displayName} approved`)}>
                        <Check />
                      </Button>
                    </li>
                  ) : null,
                )}
              </ul>
            </Card>
          ) : null}

          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-display font-bold text-ink">
              <ShieldCheck className="size-5 text-success" /> Safety tips
            </h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-ink">
              {a.safetyTips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <Button asChild size="sm" variant="outline" className="mt-3">
              <Link href="/app/settings#safety">Schedule a safety check-in</Link>
            </Button>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="space-y-3 p-5">
            <p className="text-sm font-semibold text-ink">
              {a.participantCount} going · {a.spotsLeft > 0 ? `${a.spotsLeft} of ${a.maxParticipants - 1} guest spots left` : "Full"}
            </p>
            {a.isHost ? (
              <>
                {a.conversationId ? (
                  <Button asChild variant="accent" className="w-full">
                    <Link href={`/app/messages/${a.conversationId}`}>
                      <MessageCircle /> Group chat
                    </Link>
                  </Button>
                ) : null}
                {live ? (
                  <Button asChild variant="soft" className="w-full">
                    <Link href={`/app/activities/${a.id}/edit`}>Edit details</Link>
                  </Button>
                ) : null}
                {live ? (
                  <Button variant="outline" className="w-full text-danger" onClick={() => setConfirmCancel(true)}>
                    Cancel activity
                  </Button>
                ) : null}
              </>
            ) : a.isParticipant ? (
              <>
                <Badge tone="mint">You&apos;re going</Badge>
                {a.conversationId ? (
                  <Button asChild variant="accent" className="w-full">
                    <Link href={`/app/messages/${a.conversationId}`}>
                      <MessageCircle /> Group chat
                    </Link>
                  </Button>
                ) : null}
                <Button variant="ghost" className="w-full" onClick={() => setConfirmLeave(true)}>
                  Leave activity
                </Button>
              </>
            ) : a.myRequestStatus === "PENDING" ? (
              <>
                <Badge tone="warning">Request sent: waiting for the host</Badge>
                <Button variant="ghost" className="w-full" onClick={() => run(withdraw({ activityId: a.id }), "Request withdrawn")}>
                  Withdraw request
                </Button>
              </>
            ) : a.myRequestStatus === "DECLINED" ? (
              <p className="text-sm text-ink-muted">The host isn&apos;t able to add you to this one.</p>
            ) : a.status === "OPEN" ? (
              <Button variant="accent" className="w-full" size="lg" onClick={() => setJoinOpen(true)}>
                <Users /> Request to join
              </Button>
            ) : (
              <p className="text-sm text-ink-muted">This activity isn&apos;t taking requests.</p>
            )}
          </Card>

          <Card className="p-5">
            <p className="text-sm font-bold text-ink-muted">Host</p>
            {a.host ? (
              <Link href={`/app/profile/${a.host.id}`} className="mt-2 flex items-center gap-3">
                <Avatar seed={a.host.avatarSeed} name={a.host.displayName} photoUrl={a.host.photos[0]?.url} size={44} verified={a.host.isPhotoVerified} />
                <span className="font-semibold text-ink">{a.host.displayName} <VerifiedTick verified={a.host.isPhotoVerified} /></span>
              </Link>
            ) : null}
            {a.host && !a.isHost ? (
              <>
                <Button className="mt-3 w-full" variant="soft" onClick={() => setSpraying(true)}>
                  <span aria-hidden>🎉</span> Spray the host
                </Button>
                <SoftCashSender open={spraying} onOpenChange={setSpraying} recipient={{ id: a.host.id, name: a.host.displayName }} defaultStyle="SPRAY" title={`Spray ${a.host.displayName} for organising this! 🎉`} />
              </>
            ) : null}
            <p className="mt-4 text-sm font-bold text-ink-muted">Who&apos;s going</p>
            <ul className="mt-2 space-y-2">
              {a.participants.map((p) => (
                <li key={p.id}>
                  <Link href={`/app/profile/${p.id}`} className="flex items-center gap-2 text-sm text-ink hover:underline">
                    <Avatar seed={p.avatarSeed} name={p.displayName} photoUrl={p.photos[0]?.url} size={32} />
                    {p.displayName} <VerifiedTick verified={p.isPhotoVerified} />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          {!a.isHost ? (
            <Button variant="ghost" size="sm" className="text-ink-muted" onClick={() => setReporting(true)}>
              <Flag /> Report this activity
            </Button>
          ) : null}
        </div>
      </div>

      <Dialog open={joinOpen} onOpenChange={setJoinOpen}>
        <DialogContent title="Request to join" description="Say a quick hello to the host. They'll approve requests before the activity.">
          <Field label="Message (optional)">{(p) => <Input {...p} maxLength={300} value={joinNote} onChange={(e) => setJoinNote(e.target.value)} placeholder="Hi! I'd love to come along." />}</Field>
          <Button
            variant="accent"
            className="mt-4 w-full"
            disabled={joinState.fetching}
            onClick={async () => {
              await run(requestJoin({ activityId: a.id, message: joinNote || null }), "Request sent");
              setJoinOpen(false);
            }}
          >
            {joinState.fetching ? <Loader2 className="animate-spin" /> : null} Send request
          </Button>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={confirmLeave} onOpenChange={setConfirmLeave} title="Leave this activity?" description="You'll leave the group chat and free up your spot." confirmLabel="Leave" busy={leaveState.fetching} onConfirm={async () => { await run(leave({ activityId: a.id }), "You left the activity"); setConfirmLeave(false); }} />
      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel this activity?"
        description="Everyone who joined will be notified."
        confirmLabel="Cancel activity"
        busy={cancelState.fetching}
        onConfirm={async () => {
          await run(cancel({ activityId: a.id, reason: cancelReason || "The host had to cancel." }), "Activity cancelled");
          setConfirmCancel(false);
        }}
      >
        <Field label="Reason (shared with guests)">{(p) => <Input {...p} maxLength={300} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />}</Field>
      </ConfirmDialog>
      <ReportDialog
        open={reporting}
        onOpenChange={setReporting}
        title="Report activity"
        busy={reportState.fetching}
        onSubmit={async (reason, details) => {
          const res = await report({ activityId: a.id, reason, details: details || null });
          if (res.error) toast.error(errorMessage(res.error));
          else toast.success("Thanks. Our team will review this listing.");
          setReporting(false);
        }}
      />
    </div>
  );
}
