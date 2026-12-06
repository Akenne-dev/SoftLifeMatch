"use client";

import { Heart, HeartHandshake, Loader2, MessageCircle, Plus, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { PageHeader, SectionTitle } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/profile-art";
import { Badge, Card, Dialog, DialogContent, EmptyState, ErrorNotice, Field, Input, NativeSelect, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { CreateDoubleDateGroupMutation, DoubleDatesQuery, LeaveDoubleDateGroupMutation, LikeDoubleDateGroupMutation, RespondDoubleDateMutation } from "@/graphql/documents/engage";

export default function DoubleDatesPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: DoubleDatesQuery });
  const [createState, create] = useMutation(CreateDoubleDateGroupMutation);
  const [, respond] = useMutation(RespondDoubleDateMutation);
  const [likeState, like] = useMutation(LikeDoubleDateGroupMutation);
  const [, leave] = useMutation(LeaveDoubleDateGroupMutation);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [friendId, setFriendId] = useState("");
  const reload = () => refetch({ requestPolicy: "network-only" });

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={reload} />;
  if (fetching && !data) return <Skeleton className="h-96" />;
  if (!data) return null;
  const activeGroup = data.myDoubleDateGroups.find((g) => g.status === "ACTIVE");

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Double dates"
        title="Bring a friend, meet another pair"
        description="Team up with a friend and discover other pairs for group plans. Group likes never create one-to-one matches."
        actions={
          <Button variant="accent" onClick={() => setOpen(true)} disabled={data.doubleDateFriendOptions.length === 0}>
            <Plus /> Create a group
          </Button>
        }
      />

      <section>
        <SectionTitle>Your groups</SectionTitle>
        {data.myDoubleDateGroups.length ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {data.myDoubleDateGroups.map((g) => {
              const meInvited = g.members.some((m) => m.isMe && m.status === "INVITED");
              return (
                <Card key={g.id} className="p-5">
                  <div className="flex items-center justify-between">
                    <p className="font-display text-lg font-bold text-ink">{g.name}</p>
                    <Badge tone={g.status === "ACTIVE" ? "mint" : "warning"}>{g.status === "ACTIVE" ? "Active" : "Waiting for your friend"}</Badge>
                  </div>
                  {g.bio ? <p className="mt-1 text-sm text-ink-muted">{g.bio}</p> : null}
                  <div className="mt-3 flex gap-3">
                    {g.members.map((m) => (
                      <span key={m.profile?.id ?? m.status} className="flex items-center gap-2 text-sm text-ink">
                        <Avatar seed={m.profile?.avatarSeed ?? "x"} name={m.profile?.displayName ?? "?"} photoUrl={m.profile?.photos[0]?.url} size={32} href={m.profile && !m.isMe ? `/app/profile/${m.profile.id}` : undefined} />
                        {m.isMe ? "You" : m.profile ? <Link href={`/app/profile/${m.profile.id}`} className="hover:underline">{m.profile.displayName}</Link> : "?"}
                        {m.status === "INVITED" ? <span className="text-xs text-ink-muted">(invited)</span> : null}
                      </span>
                    ))}
                  </div>
                  <div className="mt-4 flex gap-2">
                    {meInvited ? (
                      <>
                        <Button size="sm" variant="accent" onClick={async () => { await respond({ groupId: g.id, accept: true }); reload(); }}>
                          Accept invite
                        </Button>
                        <Button size="sm" variant="outline" onClick={async () => { await respond({ groupId: g.id, accept: false }); reload(); }}>
                          Decline
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={async () => { await leave({ groupId: g.id }); reload(); }}>
                        Leave group
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <EmptyState icon={<HeartHandshake />} title="No double-date groups yet" body={data.doubleDateFriendOptions.length ? "Create a group with one of your friends." : "Connect with someone in Friendship mode first, then team up."} />
        )}
      </section>

      {data.doubleDateMatches.length ? (
        <section>
          <SectionTitle>Double-date matches</SectionTitle>
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {data.doubleDateMatches.map((m) => (
              <li key={m.id} className="flex items-center justify-between rounded-2xl theme-ivory p-4 shadow-soft">
                <span className="font-semibold text-ink">{m.groups.map((g) => g.name).join(" × ")}</span>
                {m.conversationId ? (
                  <Button asChild size="sm" variant="accent">
                    <Link href={`/app/messages/${m.conversationId}`}>
                      <MessageCircle /> Group chat
                    </Link>
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <SectionTitle>Discover pairs</SectionTitle>
        {!activeGroup ? <p className="mb-3 text-sm text-ink-muted">You&apos;ll be able to like pairs once you have an active group.</p> : null}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.discoverDoubleDateGroups.map((g) => (
            <Card key={g.id} className="p-5">
              <div className="flex -space-x-3">
                {g.members.map((m) => (
                  <Avatar key={m.profile?.id ?? m.status} seed={m.profile?.avatarSeed ?? "x"} name={m.profile?.displayName ?? "?"} photoUrl={m.profile?.photos[0]?.url} size={52} className="rounded-full ring-4 ring-surface" href={m.profile ? `/app/profile/${m.profile.id}` : undefined} />
                ))}
              </div>
              <p className="mt-3 font-display text-lg font-bold text-ink">{g.name}</p>
              <p className="text-sm text-ink-muted">
                {g.members.map((m) => `${m.profile?.displayName}${m.profile?.age ? `, ${m.profile.age}` : ""}`).join(" & ")}
                {g.city ? ` · ${g.city}` : ""}
              </p>
              {g.bio ? <p className="mt-2 text-sm text-ink">{g.bio}</p> : null}
              <Button
                className="mt-4 w-full"
                variant={g.likedByMyGroup ? "outline" : "accent"}
                disabled={!activeGroup || g.likedByMyGroup || likeState.fetching}
                onClick={async () => {
                  if (!activeGroup) return;
                  const res = await like({ fromGroupId: activeGroup.id, toGroupId: g.id });
                  if (res.error) return toast.error(errorMessage(res.error));
                  toast.success(res.data!.likeDoubleDateGroup.matched ? "It's a double-date match! Check your group chat." : "Liked! If they like you back, a group chat opens.");
                  reload();
                }}
              >
                <Heart /> {g.likedByMyGroup ? "Liked" : "Like this pair"}
              </Button>
            </Card>
          ))}
        </div>
      </section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Create a double-date group" description="Invite a friend you're connected with. The group goes live once they accept.">
          <div className="space-y-3">
            <Field label="Group name">{(p) => <Input {...p} maxLength={50} value={name} onChange={(e) => setName(e.target.value)} placeholder="Brunch & Banter" />}</Field>
            <Field label="About you two">{(p) => <Input {...p} maxLength={300} value={bio} onChange={(e) => setBio(e.target.value)} />}</Field>
            <Field label="Friend">
              {(p) => (
                <NativeSelect {...p} value={friendId} onChange={(e) => setFriendId(e.target.value)}>
                  <option value="">Choose a friend…</option>
                  {data.doubleDateFriendOptions.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.displayName}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <Button
              variant="accent"
              className="w-full"
              disabled={!name.trim() || !friendId || createState.fetching}
              onClick={async () => {
                const res = await create({ input: { name, bio: bio || null, friendId } });
                if (res.error) return toast.error(errorMessage(res.error));
                toast.success("Invite sent to your friend");
                setOpen(false);
                setName("");
                setBio("");
                setFriendId("");
                reload();
              }}
            >
              {createState.fetching ? <Loader2 className="animate-spin" /> : <Users />} Create group
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
