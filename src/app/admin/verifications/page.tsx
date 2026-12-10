"use client";

import { BadgeCheck, Check, Clock, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { ProfileArt } from "@/components/ui/profile-art";
import { Badge, Card, EmptyState, ErrorNotice, Input, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ReviewVerificationMutation, VerificationQueueQuery } from "@/graphql/documents/trust";
import { sized } from "@/lib/media";
import { formatDateTime, timeAgo } from "@/lib/utils";

/** The selfie, large, with the member's profile photos beside it to compare. */
function Photos({ id, name, selfie, seed, photos }: { id: string; name: string; selfie: string | null; seed: string | null; photos: string[] }) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <figure>
        {selfie ? (
          <a href={selfie} target="_blank" rel="noopener noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element -- signed private evidence URL */}
            <img src={sized(selfie, 128)} alt={`Verification selfie of ${name}`} loading="lazy" className="size-32 rounded-2xl object-cover" />
          </a>
        ) : (
          <ProfileArt seed={seed ?? id} name={name} className="size-32 text-xl" />
        )}
        <figcaption className="mt-1 text-xs font-semibold text-ink-muted">Selfie</figcaption>
      </figure>
      {photos.length ? (
        <figure className="min-w-0">
          <div className="flex flex-wrap gap-2">
            {photos.map((url, i) => (
              <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element -- signed, private media URL */}
                <img src={sized(url, 64)} alt={`Profile photo ${i + 1} of ${name}`} loading="lazy" className="size-16 rounded-xl object-cover" />
              </a>
            ))}
          </div>
          <figcaption className="mt-1 text-xs font-semibold text-ink-muted">Profile photos</figcaption>
        </figure>
      ) : (
        <p className="text-xs text-ink-muted">No profile photos yet.</p>
      )}
    </div>
  );
}

export default function VerificationsPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: VerificationQueueQuery, requestPolicy: "cache-and-network" });
  const [state, review] = useMutation(ReviewVerificationMutation);
  const [notes, setNotes] = useState<Record<string, string>>({});

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  const items = data?.verificationQueue ?? [];
  const verified = data?.verifiedMembers ?? [];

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

      <h2 className="section-title">Waiting for review{data ? ` (${items.length})` : ""}</h2>
      {fetching && !data ? (
        <Skeleton className="h-64" />
      ) : items.length === 0 ? (
        <EmptyState icon={<BadgeCheck />} title="Nothing to review" body="New submissions appear here." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((v) => (
            <Card key={v.id} className="space-y-4 p-5">
              <div className="min-w-0 text-sm">
                <p className="flex flex-wrap items-center gap-2 font-display text-lg font-bold text-ink">
                  {v.user.displayName}
                  <Badge>
                    <Clock className="size-3" /> Waiting
                  </Badge>
                  {v.priority ? <Badge tone="accent">Priority (Premium)</Badge> : null}
                </p>
                <p className="text-ink-muted">{v.user.email}</p>
                <p className="mt-2 text-ink">
                  Requested pose: <strong>{v.poseHint}</strong>
                </p>
                <p className="text-xs text-ink-muted">Submitted {timeAgo(v.createdAt)} ago</p>
              </div>
              <Photos id={v.id} name={v.user.displayName} selfie={v.evidenceUrl ?? null} seed={v.evidenceSeed ?? null} photos={v.photoUrls} />
              <Input aria-label="Review note" placeholder="Note (required for rejection)" value={notes[v.id] ?? ""} onChange={(e) => setNotes({ ...notes, [v.id]: e.target.value })} />
              <div className="flex gap-2">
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

      <h2 className="section-title pt-3">Verified members{data ? ` (${verified.length})` : ""}</h2>
      {fetching && !data ? (
        <Skeleton className="h-40" />
      ) : verified.length === 0 ? (
        <p className="text-sm text-ink-muted">Nobody has been verified yet. Approved members stay listed here.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {verified.map((v) => (
            <li key={v.id}>
              <Card className="space-y-4 p-5">
                <div className="min-w-0 text-sm">
                  <p className="flex flex-wrap items-center gap-2 font-display text-lg font-bold text-ink">
                    {v.user.displayName}
                    <Badge tone="verified">
                      <BadgeCheck className="size-3" /> Verified
                    </Badge>
                  </p>
                  <p className="text-ink-muted">{v.user.email}</p>
                  <p className="text-xs text-ink-muted">
                    {v.reviewedAt ? `Verified on ${formatDateTime(v.reviewedAt)}` : "Verified"}
                    {v.poseHint ? ` · Pose: ${v.poseHint}` : ""}
                  </p>
                </div>
                <Photos id={v.id} name={v.user.displayName} selfie={v.evidenceUrl ?? null} seed={v.evidenceSeed ?? null} photos={v.photoUrls} />
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
