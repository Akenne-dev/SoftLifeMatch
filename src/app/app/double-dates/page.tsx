"use client";

import { Check, Heart, Loader2, MapPin, MessageCircle, MessagesSquare, Plus, SlidersHorizontal, Users, UsersRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { VerifiedTick } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/profile-art";
import { Badge, Dialog, DialogContent, ErrorNotice, Field, Input, NativeSelect, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { CreateDoubleDateGroupMutation, DoubleDatesQuery, LeaveDoubleDateGroupMutation, LikeDoubleDateGroupMutation, RespondDoubleDateMutation } from "@/graphql/documents/engage";
import type { DoubleDatesQuery as DoubleDatesData } from "@/graphql/generated/graphql";
import { cn } from "@/lib/utils";

type Pair = DoubleDatesData["discoverDoubleDateGroups"][number];

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: Users, title: "Invite a friend", body: "Team up with a friend you vibe with." },
  { icon: SlidersHorizontal, title: "Set your vibe", body: "Choose the kind of plans you both enjoy." },
  { icon: UsersRound, title: "Discover other pairs", body: "Find and like other pairs for group hangouts." },
];

function SparkRays({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 30" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
      <path d="M4 26 L22 8" />
      <path d="M14 6 L22 4" />
      <path d="M26 10 L27 18" />
    </svg>
  );
}

/** Interests the pair has between them: shared ones first. */
function pairInterests(p: Pair) {
  const [a, b] = p.members.map((m) => m.profile?.interests ?? []);
  const shared = (a ?? []).filter((i) => (b ?? []).some((j) => j.id === i.id));
  const rest = [...(a ?? []), ...(b ?? [])].filter((i) => !shared.some((s) => s.id === i.id));
  const seen = new Set<string>();
  return [...shared, ...rest].filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)));
}

function PairFaces({ pair, size }: { pair: Pair; size: number }) {
  return (
    <span className="flex -space-x-3">
      {pair.members.map((m) => (
        <Avatar key={m.profile?.id ?? m.status} seed={m.profile?.avatarSeed ?? "x"} name={m.profile?.displayName ?? "?"} photoUrl={m.profile?.photos[0]?.url} size={size} className="rounded-full ring-4 ring-surface" />
      ))}
    </span>
  );
}

export default function DoubleDatesPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: DoubleDatesQuery });
  const [createState, create] = useMutation(CreateDoubleDateGroupMutation);
  const [, respond] = useMutation(RespondDoubleDateMutation);
  const [likeState, like] = useMutation(LikeDoubleDateGroupMutation);
  const [, leave] = useMutation(LeaveDoubleDateGroupMutation);
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState<Pair | null>(null);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [friendId, setFriendId] = useState("");
  const reload = () => refetch({ requestPolicy: "network-only" });

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={reload} />;
  if (fetching && !data) return <Skeleton className="h-96" />;
  if (!data) return null;
  const activeGroup = data.myDoubleDateGroups.find((g) => g.status === "ACTIVE");
  const canCreate = data.doubleDateFriendOptions.length > 0;
  const startCreate = () => (canCreate ? setOpen(true) : toast.message("Connect with someone in Friendship mode first, then you can team up."));

  async function likePair(p: Pair) {
    if (!activeGroup) return;
    const res = await like({ fromGroupId: activeGroup.id, toGroupId: p.id });
    if (res.error) return toast.error(errorMessage(res.error));
    toast.success(res.data!.likeDoubleDateGroup.matched ? "It's a double-date match! Check your group chat." : "Liked! If they like you back, a group chat opens.");
    setViewing(null);
    reload();
  }

  return (
    <div className="space-y-6 sm:space-y-7">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-ink sm:text-sm">Double dates</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-accent-ink sm:text-5xl">Bring a friend, meet another pair</h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted sm:text-base">Team up with a friend and discover other pairs for group plans. Group likes never create one-to-one matches.</p>
        </div>
        <Button variant="accent" className="h-11 w-full shrink-0 rounded-full px-6 sm:mt-6 sm:w-auto" onClick={startCreate}>
          <Plus /> Create a group
        </Button>
      </header>

      {/* Your groups, or the getting-started card */}
      {data.myDoubleDateGroups.length ? (
        <section aria-labelledby="your-groups" className="space-y-3">
          <h2 id="your-groups" className="font-display text-2xl font-extrabold text-accent-ink">Your pair</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {data.myDoubleDateGroups.map((g) => {
              const meInvited = g.members.some((m) => m.isMe && m.status === "INVITED");
              return (
                <div key={g.id} className="rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-5 shadow-soft">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex -space-x-3">
                      {g.members.map((m) => (
                        <Avatar key={m.profile?.id ?? m.status} seed={m.profile?.avatarSeed ?? "x"} name={m.profile?.displayName ?? "?"} photoUrl={m.profile?.photos[0]?.url} size={64} className="rounded-full ring-4 ring-surface" />
                      ))}
                    </span>
                    <Badge tone={g.status === "ACTIVE" ? "mint" : "warning"}>{g.status === "ACTIVE" ? "Active" : meInvited ? "You're invited" : "Waiting for your friend"}</Badge>
                  </div>
                  <p className="mt-3 font-display text-xl font-bold text-accent-ink">{g.name}</p>
                  <p className="text-sm text-ink-muted">
                    {g.members.map((m) => (m.isMe ? "You" : (m.profile?.displayName ?? "?")) + (m.status === "INVITED" ? " (invited)" : "")).join(" & ")}
                    {g.city ? ` · ${g.city}` : ""}
                  </p>
                  {g.bio ? <p className="mt-2 text-sm text-ink">{g.bio}</p> : null}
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
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <section aria-labelledby="first-team" className="relative overflow-hidden rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft sm:p-6">
          <SparkRays className="absolute right-5 top-5 size-7 text-[#E9A93F] sm:size-9" />
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-6">
            <div className="flex items-center gap-3 lg:block lg:shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element -- a small, pre-sized illustration */}
              <img src="/images/double-dates-friends.png" alt="Two friends laughing together" width={285} height={238} className="h-auto w-28 shrink-0 mix-blend-multiply sm:w-40 lg:w-[285px]"
                style={{ maskImage: "radial-gradient(ellipse 72% 70% at 50% 50%, #000 62%, transparent 100%)", WebkitMaskImage: "radial-gradient(ellipse 72% 70% at 50% 50%, #000 62%, transparent 100%)" }}
              />
              <h2 id="first-team" className="font-display text-lg font-extrabold leading-tight text-accent-ink sm:text-2xl lg:hidden">Your first double-date team starts here</h2>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="hidden font-display text-2xl font-extrabold text-accent-ink lg:block xl:text-3xl">Your first double-date team starts here</h2>
              <ol className="mt-1 grid grid-cols-1 gap-3 lg:mt-6 lg:grid-cols-3 lg:gap-4">
                {STEPS.map((s, i) => {
                  const StepIcon = s.icon;
                  return (
                    <li key={s.title} className="flex items-start gap-3 lg:flex-col lg:gap-2">
                      <span className="flex items-center gap-2.5">
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#E9A93F] text-sm font-bold text-white">{i + 1}</span>
                        <span aria-hidden className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent-ink lg:size-12">
                          <StepIcon className="size-5 lg:size-6" />
                        </span>
                      </span>
                      <span>
                        <span className="block font-display font-bold text-ink lg:text-lg">{s.title}</span>
                        <span className="block text-xs text-ink-muted lg:text-sm">{s.body}</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
              <div className="mt-5 flex justify-center">
                <Button variant="accent" className="h-11 w-full rounded-full px-7 sm:w-auto" onClick={startCreate}>
                  <UsersRound /> Create your pair
                </Button>
              </div>
              {!canCreate ? <p className="mt-2 text-center text-xs text-ink-muted">Connect with someone in Friendship mode first, then team up.</p> : null}
            </div>
          </div>
        </section>
      )}

      {data.doubleDateMatches.length ? (
        <section aria-labelledby="dd-matches" className="space-y-3">
          <h2 id="dd-matches" className="font-display text-2xl font-extrabold text-accent-ink">Double-date matches</h2>
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {data.doubleDateMatches.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 rounded-2xl border border-ink/8 theme-ivory p-4 shadow-soft">
                <span className="font-semibold text-ink">{m.groups.map((g) => g.name).join(" × ")}</span>
                {m.conversationId ? (
                  <Button asChild size="sm" variant="accent" className="rounded-full">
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

      <section aria-labelledby="discover-pairs">
        <h2 id="discover-pairs" className="font-display text-2xl font-extrabold text-accent-ink sm:text-3xl">Discover pairs</h2>
        <p className="mb-4 text-sm text-ink-muted">Explore other friend pairs who are open to group plans and shared experiences.</p>
        {data.discoverDoubleDateGroups.length ? (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.discoverDoubleDateGroups.map((g) => {
              const tags = pairInterests(g).slice(0, 3);
              return (
                <li key={g.id} className="flex flex-col rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft">
                  <div className="flex items-start justify-between gap-2">
                    <PairFaces pair={g} size={76} />
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-mint px-2.5 py-1 text-xs font-semibold text-mint-deep">
                      <Users className="size-3.5" /> {g.members.length} friends
                    </span>
                  </div>
                  <p className="mt-3 font-display text-xl font-bold text-accent-ink">{g.name}</p>
                  {g.city ? (
                    <p className="flex items-center gap-1 text-sm text-ink-muted">
                      <MapPin className="size-4 text-accent-strong" /> {g.city}
                    </p>
                  ) : null}
                  {tags.length ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {tags.map((t) => (
                        <span key={t.id} className="inline-flex items-center gap-1 rounded-full border border-ink/10 bg-surface/80 px-2.5 py-1 text-xs font-semibold text-ink">
                          <Icon name={t.icon} className="size-3.5" /> {t.name}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  <div className="mt-auto pt-4">
                    <Button variant="outline" className="h-11 w-full rounded-full border-accent-strong/30 font-semibold text-accent-ink" onClick={() => setViewing(g)}>
                      {g.likedByMyGroup ? <><Check /> Liked · view pair</> : "View pair"}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-6 text-center text-sm text-ink-muted shadow-soft">No other pairs to show yet. Create yours and they&apos;ll be able to find you too.</p>
        )}
      </section>

      <section aria-label="How Double Dates work" className="grid grid-cols-1 gap-4 rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft sm:p-5 md:grid-cols-[auto_1fr_1fr] md:items-center md:gap-6">
        <div className="flex items-center gap-3">
          <span aria-hidden className="grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent-ink">
            <UsersRound className="size-7" />
          </span>
          <h2 className="font-display text-xl font-extrabold text-accent-ink">How Double Dates work</h2>
        </div>
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-mint text-mint-deep"><Check className="size-5" /></span>
          <p className="text-sm text-ink-muted"><span className="block font-semibold text-ink">Mutual group interest</span>You and another pair both like each other as a group.</p>
        </div>
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink"><MessagesSquare className="size-5" /></span>
          <p className="text-sm text-ink-muted"><span className="block font-semibold text-ink">Group chat</span>When there&apos;s a match, you&apos;ll get a shared group chat to plan together.</p>
        </div>
      </section>

      <Dialog open={Boolean(viewing)} onOpenChange={(o) => !o && setViewing(null)}>
        {viewing ? (
          <DialogContent title={viewing.name} description={viewing.city ? `A friend pair in ${viewing.city}` : "A friend pair"}>
            <div className="space-y-4">
              {viewing.bio ? <p className="rounded-2xl bg-canvas p-3 text-sm text-ink">{viewing.bio}</p> : null}
              <ul className="space-y-2">
                {viewing.members.map((m) =>
                  m.profile ? (
                    <li key={m.profile.id} className="flex items-center gap-3 rounded-2xl border border-ink/8 p-3">
                      <Avatar seed={m.profile.avatarSeed} name={m.profile.displayName} photoUrl={m.profile.photos[0]?.url} size={52} />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1 font-semibold text-ink">
                          {m.profile.displayName}
                          {m.profile.age ? `, ${m.profile.age}` : ""} <VerifiedTick verified={m.profile.isPhotoVerified} />
                        </p>
                        <p className="truncate text-xs text-ink-muted">{m.profile.interests.slice(0, 4).map((i) => i.name).join(" · ")}</p>
                      </div>
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/app/profile/${m.profile.id}`}>Profile</Link>
                      </Button>
                    </li>
                  ) : null,
                )}
              </ul>
              <Button variant="accent" className={cn("w-full rounded-full")} disabled={!activeGroup || viewing.likedByMyGroup || likeState.fetching} onClick={() => void likePair(viewing)}>
                {likeState.fetching ? <Loader2 className="animate-spin" /> : <Heart />} {viewing.likedByMyGroup ? "Your pair liked them" : "Like this pair"}
              </Button>
              {!activeGroup ? <p className="text-center text-xs text-ink-muted">Create your pair first, and once your friend accepts you can like other pairs.</p> : null}
            </div>
          </DialogContent>
        ) : null}
      </Dialog>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Create your pair" description="Invite a friend you're connected with. Your pair goes live once they accept.">
          <div className="space-y-3">
            <Field label="Pair name">{(p) => <Input {...p} maxLength={50} value={name} onChange={(e) => setName(e.target.value)} placeholder="The Brunch Duo" />}</Field>
            <Field label="About you two">{(p) => <Input {...p} maxLength={300} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Two friends who love brunch, live music and board games." />}</Field>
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
              className="w-full rounded-full"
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
              {createState.fetching ? <Loader2 className="animate-spin" /> : <Users />} Create pair
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
