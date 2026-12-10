"use client";

import { Images, Loader2, ShieldAlert, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { Badge, Card, ConfirmDialog, ErrorNotice, Input, NativeSelect, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { AdminContentQuery, AdminDeleteCommunityMutation, AdminRemoveActivityMutation, AdminRemovePhotoMutation } from "@/graphql/documents/trust";
import { PHOTO_REMOVAL_CATEGORIES, PHOTO_STRIKE_LIMIT, type PhotoRemovalCategory } from "@/server/domain/photoStrikes";
import { formatDateTime, timeAgo } from "@/lib/utils";

type Target = { kind: "activity" | "community"; id: string; label: string };
type PhotoTarget = { id: string; owner: string; strikes: number };

/** Everything members publish: activities, communities and profile photos. */
export default function AdminContentPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: AdminContentQuery, requestPolicy: "cache-and-network" });
  const [activityState, removeActivity] = useMutation(AdminRemoveActivityMutation);
  const [communityState, removeCommunity] = useMutation(AdminDeleteCommunityMutation);
  const [photoState, removePhoto] = useMutation(AdminRemovePhotoMutation);
  const [target, setTarget] = useState<Target | null>(null);
  const [reason, setReason] = useState("");
  const [openAlbum, setOpenAlbum] = useState<string | null>(null);
  const [photoTarget, setPhotoTarget] = useState<PhotoTarget | null>(null);
  const [category, setCategory] = useState<PhotoRemovalCategory>("SENSITIVE");
  const [note, setNote] = useState("");
  const [strike, setStrike] = useState(true);

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (fetching && !data) return <Skeleton className="h-96" />;
  if (!data) return null;

  const ask = (t: Target) => {
    setReason("");
    setTarget(t);
  };
  function askPhoto(t: PhotoTarget) {
    setCategory("SENSITIVE");
    setStrike(true);
    setNote("");
    setPhotoTarget(t);
  }

  async function confirmPhoto() {
    if (!photoTarget) return;
    const res = await removePhoto({ photoId: photoTarget.id, category, note: note.trim() || null, countsAsStrike: strike });
    if (res.error) return toast.error(errorMessage(res.error));
    const r = res.data!.adminRemovePhoto;
    toast.success(r.banned ? "Photo removed. That was the third strike, so the account is banned." : strike ? `Photo removed. Strike ${r.strikes} of ${r.strikeLimit}.` : "Photo removed. No strike given.");
    setPhotoTarget(null);
    refetch({ requestPolicy: "network-only" });
  }

  const albums = data.adminPhotoAlbums;
  const album = albums.find((a) => a.user.id === openAlbum) ?? null;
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
        : await removeCommunity({ communityId: target.id, reason });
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
          <TabsTrigger value="photos">Photos ({albums.length} {albums.length === 1 ? "member" : "members"})</TabsTrigger>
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

        <TabsContent value="photos" className="mt-4 space-y-4">
          {albums.length === 0 ? <p className="text-sm text-ink-muted">No photos uploaded yet.</p> : null}
          {album ? (
            <Card className="space-y-4 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-bold text-ink">{album.user.displayName}&apos;s photos</p>
                  <p className="text-xs text-ink-muted">
                    {album.photos.length} {album.photos.length === 1 ? "photo" : "photos"} · {album.user.email}
                  </p>
                </div>
                {album.strikes ? (
                  <Badge tone="danger">
                    {album.strikes} of {PHOTO_STRIKE_LIMIT} strikes
                  </Badge>
                ) : null}
                {album.user.status === "BANNED" ? <Badge tone="danger">banned</Badge> : null}
                <Button size="sm" variant="outline" onClick={() => setOpenAlbum(null)}>
                  <X /> Close
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {album.photos.map((p) => (
                  <div key={p.id} className="space-y-2">
                    {p.url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- signed private media URL
                      <img src={p.url} alt={`Photo uploaded by ${album.user.displayName}`} loading="lazy" className="aspect-[3/4] w-full rounded-xl object-cover object-[50%_18%]" />
                    ) : null}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-ink-muted">{timeAgo(p.createdAt)} ago</span>
                      <Button size="sm" variant="outline" className="text-danger" onClick={() => askPhoto({ id: p.id, owner: album.user.displayName, strikes: album.strikes })}>
                        <Trash2 /> Remove
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {albums.map((a) => (
              <button key={a.user.id} type="button" onClick={() => setOpenAlbum(a.user.id === openAlbum ? null : a.user.id)} aria-pressed={a.user.id === openAlbum} className="text-left">
                <Card className={`space-y-2 p-2 transition hover:-translate-y-0.5 ${a.user.id === openAlbum ? "ring-2 ring-accent-ink" : ""}`}>
                  <div className="relative">
                    {a.photos[0]?.url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- signed private media URL
                      <img src={a.photos[0].url} alt={`Album cover for ${a.user.displayName}`} loading="lazy" className="aspect-[3/4] w-full rounded-xl object-cover object-[50%_18%]" />
                    ) : (
                      <div className="grid aspect-[3/4] w-full place-items-center rounded-xl bg-ink/5">
                        <Images className="size-8 text-ink-muted" />
                      </div>
                    )}
                    <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-xs font-bold text-white">
                      <Images className="size-3" /> {a.photos.length}
                    </span>
                    {a.strikes ? (
                      <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-danger px-2 py-0.5 text-xs font-bold text-white">
                        <ShieldAlert className="size-3" /> {a.strikes}/{PHOTO_STRIKE_LIMIT}
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate px-1 text-sm font-semibold text-ink">{a.user.displayName}</p>
                  <p className="px-1 pb-1 text-xs text-ink-muted">
                    {a.photos.length} {a.photos.length === 1 ? "photo" : "photos"} · tap to open
                  </p>
                </Card>
              </button>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={Boolean(photoTarget)}
        onOpenChange={(o) => !o && setPhotoTarget(null)}
        title={`Remove ${photoTarget?.owner ?? "this member"}'s photo?`}
        description="Choose why. The member is told the reason in their notifications."
        confirmLabel={strike ? "Remove and give a strike" : "Remove photo"}
        busy={photoState.fetching}
        onConfirm={confirmPhoto}
      >
        <div className="space-y-3">
          <NativeSelect
            aria-label="Why is this photo being removed?"
            value={category}
            onChange={(e) => {
              const next = e.target.value as PhotoRemovalCategory;
              setCategory(next);
              setStrike(PHOTO_REMOVAL_CATEGORIES[next].strike);
            }}
          >
            {(Object.keys(PHOTO_REMOVAL_CATEGORIES) as PhotoRemovalCategory[]).map((k) => (
              <option key={k} value={k}>
                {PHOTO_REMOVAL_CATEGORIES[k].label}
              </option>
            ))}
          </NativeSelect>
          <Input aria-label="Extra detail" value={note} onChange={(e) => setNote(e.target.value)} placeholder={category === "OTHER" ? "Say what was wrong (required)" : "Extra detail (optional)"} />
          <label className="flex items-start gap-2.5 text-sm text-ink">
            <input type="checkbox" checked={strike} onChange={(e) => setStrike(e.target.checked)} className="mt-0.5 size-4 accent-[var(--accent-strong)]" />
            <span>
              Count this as a strike
              <span className="block text-xs text-ink-muted">
                {photoTarget?.strikes ?? 0} of {PHOTO_STRIKE_LIMIT} used so far. A third strike bans the account, and that email can never sign up again.
              </span>
            </span>
          </label>
        </div>
      </ConfirmDialog>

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
