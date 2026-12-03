"use client";

import { BadgeCheck, Check, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { ProfileArt } from "@/components/ui/profile-art";
import { Badge, Card, EmptyState, ErrorNotice, Input, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ReviewVerificationMutation, VerificationQueueQuery } from "@/graphql/documents/trust";
import { timeAgo } from "@/lib/utils";

export default function VerificationsPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: VerificationQueueQuery });
  const [state, review] = useMutation(ReviewVerificationMutation);
  const [notes, setNotes] = useState<Record<string, string>>({});

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  const items = data?.verificationQueue ?? [];

  async function decide(id: string, approve: boolean) {
    const res = await review({ recordId: id, approve, note: notes[id] ?? (approve ? "Pose and face match profile photos" : "") });
    if (res.error) toast.error(errorMessage(res.error));
    else {
      toast.success(approve ? "Approved: badge now visible" : "Rejected: member notified");
      refetch({ requestPolicy: "network-only" });
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-extrabold text-ink">Photo verification</h1>
      <p className="text-ink-muted">Compare the selfie with the requested pose and the member&apos;s profile photos. Approve only if you&apos;re confident it&apos;s the same person.</p>
      {fetching && !data ? (
        <Skeleton className="h-64" />
      ) : items.length === 0 ? (
        <EmptyState icon={<BadgeCheck />} title="Nothing to review" body="New submissions appear here." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((v) => (
            <Card key={v.id} className="p-5">
              <div className="flex gap-4">
                {v.evidenceUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- signed private evidence URL
                  <img src={v.evidenceUrl} alt="Verification selfie" className="size-32 rounded-2xl object-cover" />
                ) : (
                  <ProfileArt seed={v.evidenceSeed ?? v.id} name={v.user.displayName} className="size-32 text-xl" />
                )}
                <div className="min-w-0 text-sm">
                  <p className="flex flex-wrap items-center gap-2 font-display text-lg font-bold text-ink">
                    {v.user.displayName}
                    {v.priority ? <Badge tone="accent">Priority (Premium)</Badge> : null}
                  </p>
                  <p className="text-ink-muted">{v.user.email}</p>
                  <p className="mt-2 text-ink">
                    Requested pose: <strong>{v.poseHint}</strong>
                  </p>
                  <p className="text-xs text-ink-muted">Submitted {timeAgo(v.createdAt)} ago</p>
                </div>
              </div>
              <Input className="mt-4" aria-label="Review note" placeholder="Note (required for rejection)" value={notes[v.id] ?? ""} onChange={(e) => setNotes({ ...notes, [v.id]: e.target.value })} />
              <div className="mt-3 flex gap-2">
                <Button variant="outline" className="flex-1" disabled={state.fetching || !(notes[v.id] ?? "").trim()} onClick={() => decide(v.id, false)}>
                  <X /> Reject
                </Button>
                <Button variant="accent" className="flex-1" disabled={state.fetching} onClick={() => decide(v.id, true)}>
                  <Check /> Approve
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
