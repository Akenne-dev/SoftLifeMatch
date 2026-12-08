"use client";

import { Compass, Eye, Heart, Info, Loader2, MessageCircle, Pause, Play, Search, SlidersHorizontal, Sparkles, UserRound, Users, VenetianMask, ArrowRight, Coffee, RefreshCw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { ChemistryWarmup } from "@/components/app/chemistry-warmup";
import { useShell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, ErrorNotice, Skeleton, Tabs, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ChemistryQuery, LeaveChemistryQueueMutation, PauseChemistryQueueMutation, StartChemistryMutation } from "@/graphql/documents/engage";
import { CHEMISTRY_CLIENT, formatWait, setChemistryBackground, useChemistryBackground } from "@/lib/chemistry";
import { cn } from "@/lib/utils";

const STEPS = [
  { icon: VenetianMask, title: "Pair anonymously", body: "We find a compatible person for you based on your preferences.", short: "Pair anonymously" },
  { icon: MessageCircle, title: "Answer 5 prompts", body: "You both answer the same thoughtful questions.", short: "Answer 5 prompts" },
  { icon: Eye, title: "Both choose to reveal", body: "Your profiles stay hidden until you each agree to see each other.", short: "Both choose to reveal" },
  { icon: Heart, title: "Chat if you both agree", body: "Once you both reveal, a chat opens and you can get to know each other.", short: "Chat if you both agree" },
];

const maskHeart = "radial-gradient(closest-side, #000 45%, transparent 100%)";
const maskSoft = "radial-gradient(ellipse 72% 78% at 50% 48%, #000 55%, transparent 100%)";

function Sparkle({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 28 28" className={className} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M4 6 L11 10" />
      <path d="M13 2 L15 10" />
      <path d="M22 10 L17 14" />
    </svg>
  );
}

function Dots({ active }: { active: boolean }) {
  return (
    <div aria-hidden className="flex justify-center gap-2">
      {[0, 1, 2].map((i) => (
        <span key={i} className={cn("size-2 rounded-full bg-accent-strong", i === 0 ? "opacity-100" : "opacity-30", active && "animate-pulse")} style={active ? { animationDelay: `${i * 0.25}s` } : undefined} />
      ))}
    </div>
  );
}

function Ring({ spinning }: { spinning: boolean }) {
  return <span aria-hidden className={cn("inline-block size-7 rounded-full border-[3px] border-accent-strong/20 border-t-accent-strong", spinning && "animate-spin")} />;
}

export default function ChemistryPage() {
  const router = useRouter();
  const { viewer } = useShell();
  const [{ data, fetching, error }, refetch] = useQuery({ query: ChemistryQuery, requestPolicy: "network-only" });
  const [startState, start] = useMutation(StartChemistryMutation);
  const [, leave] = useMutation(LeaveChemistryQueueMutation);
  const [pauseState, pause] = useMutation(PauseChemistryQueueMutation);
  const background = useChemistryBackground();

  const [queued, setQueued] = useState(false);
  const [paused, setPaused] = useState(false);
  const [waiting, setWaiting] = useState(0);
  const [failure, setFailure] = useState<string | null>(null);
  const busy = useRef(false);

  // Mirror the server's view of the queue whenever the query returns.
  const serverQueue = data?.chemistryQueue;
  const [syncedFor, setSyncedFor] = useState<typeof serverQueue>(undefined);
  if (serverQueue && syncedFor !== serverQueue) {
    setSyncedFor(serverQueue);
    setQueued(serverQueue.queued);
    setPaused(serverQueue.paused);
    setWaiting(serverQueue.waitingSeconds);
  }

  const active = (data?.chemistrySessions ?? []).filter((s) => s.stage !== "CONNECTED");
  const connected = (data?.chemistrySessions ?? []).filter((s) => s.stage === "CONNECTED");
  const hasActive = active.length > 0;

  // A real clock: only ticks while a search is genuinely running.
  const searching = queued && !paused && !hasActive;
  useEffect(() => {
    if (!searching) return;
    const t = window.setInterval(() => setWaiting((w) => w + 1), 1000);
    return () => window.clearInterval(t);
  }, [searching]);

  const timedOut = searching && !background && waiting >= CHEMISTRY_CLIENT.foregroundWaitSeconds;
  const animating = searching && !timedOut && !background;

  /** Join, resume, or just check for a match. Safe to call repeatedly: the server keeps one entry per person. */
  const check = useCallback(
    async (opts: { announce?: boolean } = {}) => {
      if (busy.current) return;
      busy.current = true;
      try {
        const res = await start({});
        if (res.error) {
          setFailure(errorMessage(res.error));
          return;
        }
        setFailure(null);
        const r = res.data!.startChemistrySession;
        if (r.session) {
          setChemistryBackground(false);
          toast.success(r.message);
          router.push(`/app/chemistry/${r.session.id}`);
          return;
        }
        setQueued(r.status.queued);
        setPaused(r.status.paused);
        setWaiting(r.status.waitingSeconds);
        if (opts.announce) toast(r.message);
      } catch (e) {
        setFailure(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      } finally {
        busy.current = false;
      }
    },
    [start, router],
  );

  // While searching, keep asking the server whether someone compatible has arrived.
  useEffect(() => {
    if (!searching) return;
    const ms = background || timedOut ? CHEMISTRY_CLIENT.backgroundPollMs : CHEMISTRY_CLIENT.foregroundPollMs;
    const t = window.setInterval(() => void check(), ms);
    return () => window.clearInterval(t);
  }, [searching, background, timedOut, check]);

  async function join() {
    setChemistryBackground(false);
    setFailure(null);
    await check({ announce: true });
  }

  async function leaveQueue() {
    const res = await leave({});
    if (res.error) return setFailure(errorMessage(res.error));
    setChemistryBackground(false);
    setQueued(false);
    setPaused(false);
    setWaiting(0);
    setFailure(null);
    toast("You've left the queue.");
  }

  async function togglePause() {
    if (paused) return void check();
    const res = await pause({});
    if (res.error) return setFailure(errorMessage(res.error));
    setPaused(res.data!.pauseChemistryQueue.paused);
    setChemistryBackground(false);
  }

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  const dating = viewer.profile?.datingEnabled;

  const waitingLabel = formatWait(waiting);

  // ---- the main card's content per state -------------------------------------------------
  let pill: { text: string; tone: "green" | "gold" | "danger" };
  let line1: string;
  let line2: string;
  if (failure) {
    pill = { text: "We couldn't reach the queue", tone: "danger" };
    line1 = failure;
    line2 = "Nothing is lost. Your place in the queue is kept.";
  } else if (paused) {
    pill = { text: "Search paused", tone: "gold" };
    line1 = "You won't be matched while paused.";
    line2 = "Resume whenever you're ready, or leave the queue.";
  } else if (timedOut) {
    pill = { text: "Your people might be taking a little longer", tone: "gold" };
    line1 = "We haven't found a compatible introduction just yet.";
    line2 = "You can keep waiting while you explore SoftLifeMatch, or leave and try again later.";
  } else if (searching && background) {
    pill = { text: "Waiting in the background", tone: "green" };
    line1 = "We'll notify you the moment a compatible introduction is ready.";
    line2 = "Explore SoftLifeMatch in the meantime. You can leave anytime.";
  } else if (searching) {
    pill = { text: "Looking for a compatible introduction", tone: "green" };
    line1 = "We'll look for a match while you explore.";
    line2 = "You can leave anytime.";
  } else {
    pill = { text: "Ready for a little chemistry?", tone: "green" };
    line1 = "You'll be introduced to one compatible person, anonymously.";
    line2 = "Nobody sees your name or photos unless you both choose to reveal.";
  }
  const pillCls = pill.tone === "green" ? "bg-sage-soft text-sage-deep" : pill.tone === "gold" ? "bg-accent-soft text-accent-ink" : "bg-danger/12 text-danger";

  const actions = (
    <>
      {failure ? (
        <>
          <Button variant="accent" className="min-h-11 flex-1" onClick={() => void check({ announce: true })} disabled={startState.fetching}>
            <RefreshCw className="size-4" /> Try again
          </Button>
          {queued ? (
            <Button variant="outline" className="min-h-11 flex-1" onClick={leaveQueue}>
              Leave queue
            </Button>
          ) : null}
        </>
      ) : !queued ? (
        <Button variant="accent" size="lg" className="min-h-11 w-full" onClick={join} disabled={startState.fetching}>
          {startState.fetching ? <Loader2 className="size-4 animate-spin" /> : <Heart className="size-4" />} Start Chemistry
        </Button>
      ) : paused ? (
        <>
          <Button variant="accent" className="min-h-11 flex-1" onClick={togglePause} disabled={startState.fetching}>
            <Play className="size-4" /> Resume search
          </Button>
          <Button variant="outline" className="min-h-11 flex-1" onClick={leaveQueue}>
            Leave queue
          </Button>
        </>
      ) : timedOut ? (
        <>
          <Button variant="accent" className="min-h-11 flex-1" onClick={() => setChemistryBackground(true)}>
            Continue in background
          </Button>
          <Button variant="outline" className="min-h-11 flex-1" onClick={leaveQueue}>
            Leave queue
          </Button>
        </>
      ) : (
        <>
          <Button variant="accent" className="hidden min-h-11 flex-1 sm:inline-flex" onClick={() => void check({ announce: true })} disabled={startState.fetching}>
            {startState.fetching ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />} Keep looking
          </Button>
          <Button variant="accent" className="min-h-11 flex-1 sm:hidden" onClick={togglePause} disabled={pauseState.fetching}>
            <Pause className="size-4" /> Pause search
          </Button>
          <Button variant="outline" className="hidden min-h-11 flex-1 sm:inline-flex" onClick={togglePause} disabled={pauseState.fetching}>
            <Pause className="size-4" /> Pause search
          </Button>
          <Button variant="outline" className="min-h-11 flex-1 sm:hidden" onClick={leaveQueue}>
            Leave queue
          </Button>
        </>
      )}
    </>
  );

  return (
    <div data-mode="DATING" className="space-y-5 sm:space-y-6">
      {/* Header */}
      <header className="relative">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-ink">Chemistry Mode</p>
        <h1 className="relative z-10 mt-1 max-w-md font-display text-[1.75rem] font-extrabold leading-[1.05] tracking-tight text-ink sm:max-w-none sm:text-4xl lg:text-[2.75rem]">
          Meet someone before you see them.
          <Sparkle className="ml-1 hidden size-7 -translate-y-3 align-top text-gold-text sm:inline-block lg:size-8" />
        </h1>
        <p className="relative z-10 mt-2 max-w-md text-sm text-ink-muted sm:max-w-xl sm:text-base lg:max-w-lg">A mutual blind introduction. Answer a few questions, discover your vibe, and reveal only if you both choose.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/chemistry-heart.png"
          alt=""
          aria-hidden
          width={180}
          height={125}
          className="pointer-events-none absolute -top-3 right-0 z-0 mix-blend-multiply h-20 w-auto select-none sm:h-28 lg:right-6 lg:h-36"
          style={{ maskImage: maskHeart, WebkitMaskImage: maskHeart }}
        />
      </header>

      {!dating ? (
        <EmptyState icon={<Users />} title="Chemistry Mode is part of dating" body="Switch on dating mode to be introduced to compatible people." action={<Button asChild variant="accent"><Link href="/app/settings#preferences">Dating settings</Link></Button>} />
      ) : (
        <>
          {/* Mode row */}
          <div className="flex items-center gap-3">
            <Tabs value="DATING" className="min-w-0 flex-1 sm:flex-none">
              <TabsList aria-label="Chemistry mode" className="w-full sm:w-auto">
                <TabsTrigger value="DATING" className="flex-1 sm:flex-none sm:px-6">
                  <Heart className="mr-1.5 inline size-4" /> Dating
                </TabsTrigger>
                <TabsTrigger value="COMBINED" disabled title="Chemistry connects people through dating" className="flex-1 opacity-70 sm:flex-none sm:px-6">
                  <Users className="mr-1.5 inline size-4" /> Both
                </TabsTrigger>
                <TabsTrigger value="FRIENDSHIP" disabled title="Chemistry connects people through dating" className="flex-1 opacity-70 sm:flex-none sm:px-6">
                  <UserRound className="mr-1.5 inline size-4" /> Friends
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <Button asChild variant="outline" className="ml-auto hidden h-12 rounded-full px-6 sm:inline-flex">
              <Link href="/app/settings#preferences">
                <SlidersHorizontal className="size-4" /> Your preferences
              </Link>
            </Button>
          </div>

          {hasActive ? (
            <div className="space-y-3">
              {active.map((s) => (
                <Link key={s.id} href={`/app/chemistry/${s.id}`} className="block theme-ivory rounded-[var(--radius-card)] p-5 shadow-lift transition hover:brightness-110 sm:p-6">
                  <p className="text-xs font-bold uppercase tracking-wider text-sage-deep">Stage {s.stageNumber} of 5</p>
                  <p className="mt-1 font-display text-2xl font-extrabold">{s.partner.revealed ? `You & ${s.partner.profile?.displayName}` : `You & ${s.partner.alias}`}</p>
                  <p className="mt-1 text-sm text-ink-muted">
                    {s.partner.sharedInterestCount} shared interests · {s.matchingAnswers} matching answers
                  </p>
                  <p className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-accent-ink">
                    Continue <ArrowRight className="size-4" />
                  </p>
                </Link>
              ))}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.05fr_1fr] lg:gap-6">
            {/* Main status card */}
            <Card className="flex flex-col p-4 sm:p-6">
              {fetching && !data ? (
                <Skeleton className="h-80" />
              ) : (
                <>
                  <div className="relative mx-auto w-full max-w-[26rem]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/chemistry-couple.png"
                      alt="Two people, face to face, with a heart between them"
                      width={390}
                      height={250}
                      className="h-auto w-full select-none mix-blend-multiply"
                      style={{ maskImage: maskSoft, WebkitMaskImage: maskSoft }}
                    />
                  </div>
                  <div className="-mt-2 flex flex-col items-center text-center" aria-live="polite">
                    <p className={cn("inline-flex max-w-full items-center gap-2 rounded-full px-5 py-2 text-sm font-bold sm:text-base", pillCls)}>
                      {failure ? <TriangleAlert className="size-4 shrink-0" /> : <Sparkles className="size-4 shrink-0" />}
                      <span className="truncate">{pill.text}</span>
                    </p>
                    <p className="mt-4 max-w-sm text-base text-ink sm:text-lg">
                      {line1}
                      <br className="hidden sm:block" /> <span className="text-ink/90">{line2}</span>
                    </p>
                    {queued ? (
                      <p className="mt-4 flex items-center gap-3 font-display text-lg font-extrabold text-accent-ink sm:text-2xl">
                        <Ring spinning={animating} />
                        {paused ? "Paused at" : timedOut || background ? "Waiting for" : "Searching for"} {waitingLabel}
                      </p>
                    ) : null}
                    {queued ? <div className="mt-4"><Dots active={animating} /></div> : null}
                  </div>
                  <div className="mt-5 flex w-full gap-3">{actions}</div>
                  {queued && !failure ? (
                    <>
                      <p className="mt-4 flex items-start gap-3 rounded-2xl bg-ink/6 p-3 text-xs text-ink-muted sm:text-sm">
                        <Info className="mt-0.5 size-4 shrink-0" />
                        <span>If we don&apos;t find someone soon, we&apos;ll let you know and you can get a notification when a match is available.</span>
                      </p>
                      <button type="button" onClick={leaveQueue} className="mx-auto mt-3 hidden text-sm font-semibold text-ink-muted underline-offset-4 hover:underline sm:block">
                        Leave queue
                      </button>
                    </>
                  ) : null}
                </>
              )}
            </Card>

            <div className="space-y-5 lg:space-y-6">
              {/* Desktop: full explainer */}
              <Card className="hidden p-6 lg:block">
                <h2 className="flex items-center gap-3 font-display text-xl font-extrabold text-ink">
                  <Sparkles className="size-6" /> Your blind introduction
                </h2>
                <ol className="mt-4 space-y-4">
                  {STEPS.map(({ icon: I, title, body }, i) => (
                    <li key={title} className="flex gap-4">
                      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent-ink">
                        <I className="size-6" />
                      </span>
                      <span>
                        <span className="block font-bold text-ink">
                          {i + 1}. {title}
                        </span>
                        <span className="block text-sm text-ink-muted">{body}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </Card>

              {/* Phone: compact steps */}
              <Card className="p-4 lg:hidden">
                <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-ink">
                  <Sparkles className="size-5" /> How it works
                </h2>
                <ol className="mt-3 space-y-3">
                  {STEPS.map(({ icon: I, short }, i) => (
                    <li key={short} className="flex items-center gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">
                        <I className="size-[18px]" />
                      </span>
                      <span className="text-sm font-semibold text-ink">
                        {i + 1}. {short}
                      </span>
                    </li>
                  ))}
                </ol>
              </Card>

              {/* While you wait */}
              <Card className="p-4 sm:p-6">
                <h2 className="hidden items-center gap-3 font-display text-xl font-extrabold text-ink lg:flex">
                  <Coffee className="size-6" /> While you wait
                </h2>
                <p className="hidden text-sm text-ink-muted lg:block">Make the most of your time on SoftLifeMatch.</p>
                <div className="space-y-3 lg:mt-4">
                  <ChemistryWarmup />
                  <Link href="/app/discover" className="flex min-h-12 items-center gap-3 rounded-2xl border border-ink/20 px-4 py-3 font-semibold text-ink transition hover:border-ink/40 hover:bg-ink/5">
                    <Compass className="size-5" /> <span className="flex-1"><span className="lg:hidden">Explore Discover while you wait</span><span className="hidden lg:inline">Explore Discover</span></span> <ArrowRight className="size-5" />
                  </Link>
                </div>
              </Card>

              {connected.length ? (
                <Card className="p-5">
                  <p className="font-display font-bold text-ink">Past chemistry that clicked</p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {connected.map((s) => (
                      <li key={s.id}>
                        {s.matchId ? (
                          <Link href={`/app/matches/${s.matchId}`} className="text-accent-ink hover:underline">
                            {s.partner.profile?.displayName ?? s.partner.alias}: view match
                          </Link>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </Card>
              ) : null}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
