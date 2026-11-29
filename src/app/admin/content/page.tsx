"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { Badge, Card, ConfirmDialog, ErrorNotice, Input, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { AdminContentQuery, AdminDeleteCommunityMutation, AdminRemoveActivityMutation, AdminRemovePhotoMutation } from "@/graphql/documents/trust";
import { formatDateTime, timeAgo } from "@/lib/utils";

type Target = { kind: "activity" | "community" | "photo"; id: string; label: string };

/** Everything members publish: activities, communities and profile photos. */
export default function AdminContentPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: AdminContentQuery, requestPolicy: "cache-and-network" });
  const [activityState, removeActivity] = useMutation(AdminRemoveActivityMutation);
  const [communityState, removeCommunity] = useMutation(AdminDeleteCommunityMutation);
  const [photoState, removePhoto] = useMutation(AdminRemovePhotoMutation);
  const [target, setTarget] = useState<Target | null>(null);
  const [reason, setReason] = useState("");

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (fetching && !data) return <Skeleton className="h-96" />;
  if (!data) return null;

  const ask = (t: Target) => {
    setReason("");
    setTarget(t);
  };
  const removeButton = (t: Target) => (
    <Button size="sm" variant="outline" className="text-danger" onClick={() => ask(t)}>
      <Trash2 /> Remove
    </Button>
  );

  async function confirm() {
    if (!target) return;
    const res =
      target.kind === "activity"
        ? await removeActivity({ activityId: target.id, reason })
        : target.kind === "community"
          ? await removeCommunity({ communityId: target.id, reason })
          : await removePhoto({ photoId: target.id, reason });
    if (res.error) return toast.error(errorMessage(res.error));
    toast.success("Removed");
    setTarget(null);
    refetch({ requestPolicy: "network-only" });
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold text-ink">Content</h1>
      <Tabs defaultValue="activities">
        <TabsList>
          <TabsTrigger value="activities">Activities ({data.adminActivities.length})</TabsTrigger>
          <TabsTrigger value="communities">Communities ({data.adminCommunities.length})</TabsTrigger>
          <TabsTrigger value="photos">Photos ({data.adminPhotos.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="activities" className="mt-4 space-y-3">
          {data.adminActivities.length === 0 ? <p className="text-sm text-ink-muted">No activities posted yet.</p> : null}
          {data.adminActivities.map((a) => (
            <Card key={a.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">
                  {a.title} <Badge tone={a.status === "REMOVED" ? "danger" : a.status === "OPEN" ? "mint" : "neutral"}>{a.status.toLowerCase()}</Badge>
                </p>
                <p className="line-clamp-2 text-sm text-ink-muted">{a.description}</p>
                <p className="text-xs text-ink-muted">
                  {a.city} · {formatDateTime(a.startsAt)} · {a.participantCount} going · by {a.host?.displayName ?? "deleted account"}
                </p>
              </div>
              {a.status !== "REMOVED" ? removeButton({ kind: "activity", id: a.id, label: a.title }) : null}
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="communities" className="mt-4 space-y-3">
          {data.adminCommunities.length === 0 ? <p className="text-sm text-ink-muted">No communities yet.</p> : null}
          {data.adminCommunities.map((c) => (
            <Card key={c.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{c.name}</p>
                <p className="line-clamp-2 text-sm text-ink-muted">{c.description}</p>
                <p className="text-xs text-ink-muted">
                  {c.city ?? "Everywhere"} · {c.memberCount} members · by {c.creator?.displayName ?? "deleted account"}
                </p>
              </div>
              {removeButton({ kind: "community", id: c.id, label: c.name })}
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="photos" className="mt-4">
          {data.adminPhotos.length === 0 ? <p className="text-sm text-ink-muted">No photos uploaded yet.</p> : null}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
            {data.adminPhotos.map((p) => (
              <Card key={p.id} className="space-y-2 p-2">
                {p.url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- signed private media URL
                  <img src={p.url} alt={`Photo uploaded by ${p.user.displayName}`} loading="lazy" className="aspect-[3/4] w-full rounded-xl object-cover" />
                ) : null}
                <p className="truncate text-xs text-ink">
                  <span className="font-semibold">{p.user.displayName}</span> · {timeAgo(p.createdAt)}
                </p>
                {removeButton({ kind: "photo", id: p.id, label: `${p.user.displayName}'s photo` })}
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={Boolean(target)}
        onOpenChange={(o) => !o && setTarget(null)}
        title={`Remove ${target?.label ?? "this"}?`}
        description="Say why. The reason is recorded in the audit log and shown to the member where relevant."
        confirmLabel="Remove"
        busy={activityState.fetching || communityState.fetching || photoState.fetching}
        onConfirm={confirm}
      >
        <Input aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" />
        {photoState.fetching ? <Loader2 className="mt-2 size-4 animate-spin" /> : null}
      </ConfirmDialog>
    </div>
  );
}
