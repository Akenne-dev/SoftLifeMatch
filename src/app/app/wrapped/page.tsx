"use client";

import { Coins, Crown, Download, Heart, Share2, Sprout, Users, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { useQuery } from "urql";
import { useShell } from "@/components/app/shell";
import { ProfileArt } from "@/components/ui/profile-art";
import { ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { WeeklyWrappedQuery } from "@/graphql/documents/extras";
import { compactNaira } from "@/lib/softcash";

interface Wrapped {
  name: string;
  title?: string | null;
  streak: number;
  likesReceived: number;
  matchesMade: number;
  messagesSent: number;
  dashedOut: number;
  dashedIn: number;
}

function stats(w: Wrapped): [string, string][] {
  return [
    ["💖", `${w.likesReceived} ${w.likesReceived === 1 ? "like" : "likes"} received`],
    ["🤝", `${w.matchesMade} new ${w.matchesMade === 1 ? "connection" : "connections"}`],
    ["💬", `${w.messagesSent} messages sent`],
    ["🔥", `${w.streak}-day vibe streak`],
    ["💸", `${compactNaira(w.dashedOut)} SoftCash dashed out`],
    ["🪙", `${compactNaira(w.dashedIn)} SoftCash received`],
  ];
}

/** Draws the shareable card on a canvas, so it works offline and needs no server image. */
async function makeCard(w: Wrapped): Promise<Blob> {
  const size = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = 1350;
  const c = canvas.getContext("2d")!;
  const g = c.createLinearGradient(0, 0, size, 1350);
  g.addColorStop(0, "#5b1230");
  g.addColorStop(1, "#2a0a18");
  c.fillStyle = g;
  c.fillRect(0, 0, size, 1350);
  c.fillStyle = "#e8b866";
  c.font = "700 44px system-ui, sans-serif";
  c.fillText("SoftLifeMatch", 80, 120);
  c.fillStyle = "#fff3e6";
  c.font = "800 84px system-ui, sans-serif";
  c.fillText("My week", 80, 260);
  c.font = "600 40px system-ui, sans-serif";
  c.fillStyle = "#e8b866";
  c.fillText(w.name + (w.title ? `  ·  ${w.title}` : ""), 80, 330);
  c.fillStyle = "#fff3e6";
  c.font = "700 54px system-ui, sans-serif";
  stats(w).forEach(([emoji, text], i) => c.fillText(`${emoji}  ${text}`, 80, 470 + i * 115));
  c.fillStyle = "#e8b866";
  c.font = "600 36px system-ui, sans-serif";
  c.fillText("softlifematch.onrender.com", 80, 1260);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't make the picture"))), "image/png"));
}

function SparkRays({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 40" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
      <path d="M6 4 L10 14" />
      <path d="M16 20 L27 16" />
      <path d="M14 30 L24 34" />
    </svg>
  );
}

export default function WrappedPage() {
  const { viewer } = useShell();
  const [{ data, error }, refetch] = useQuery({ query: WeeklyWrappedQuery, requestPolicy: "cache-and-network" });
  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (!data) return <Skeleton className="h-[60vh]" />;
  const w = data.weeklyWrapped;

  async function share(download: boolean) {
    try {
      const blob = await makeCard(w);
      const file = new File([blob], "my-softlifematch-week.png", { type: "image/png" });
      if (!download && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: "My week on SoftLifeMatch" });
      else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error((e as Error).message);
    }
  }

  const me = viewer?.profile;
  const glance: { icon: LucideIcon; tone: string; title: string; body: string }[] = [
    {
      icon: Sprout,
      tone: "bg-mint text-mint-deep",
      title: w.messagesSent || w.streak ? "You stayed active" : "A quiet week",
      body: w.messagesSent ? `You sent ${w.messagesSent} ${w.messagesSent === 1 ? "message" : "messages"}${w.streak ? ` and kept a ${w.streak}-day vibe streak` : " and kept the conversations going"}.` : "No messages this week. A quick hello can go a long way.",
    },
    {
      icon: Users,
      tone: "bg-notice text-notice-ink",
      title: w.matchesMade ? "Your network grew" : "Room to grow",
      body: w.matchesMade ? `You made ${w.matchesMade} new ${w.matchesMade === 1 ? "connection" : "connections"} this week. Keep it up!` : `${w.likesReceived} ${w.likesReceived === 1 ? "person" : "people"} liked you this week. Say hi to someone new.`,
    },
    {
      icon: Coins,
      tone: "bg-notice text-notice-ink",
      title: "SoftCash flow",
      body: `You dashed out ${compactNaira(w.dashedOut)} and received ${compactNaira(w.dashedIn)} SoftCash.`,
    },
  ];

  return (
    <div className="space-y-5">
      <header>
        <p className="page-eyebrow">Weekly Wrapped</p>
        <h1 className="page-title mt-1">
          Your week on SoftLifeMatch
          <SparkRays className="ml-1 inline-block h-5 w-4 -translate-y-2 text-[#E9A93F] sm:h-6 sm:w-5 sm:-translate-y-3" />
        </h1>
        <p className="page-lede mt-1.5">The last 7 days at a glance. Share it on your WhatsApp status or Instagram.</p>
      </header>

      <section aria-label="Your week" className="relative overflow-hidden rounded-[var(--radius-card)] bg-gradient-to-br from-[#8E1A3A] via-[#7A1530] to-[#5E0F25] p-5 text-white shadow-soft sm:p-7">
        <Heart aria-hidden className="absolute -bottom-3 right-6 size-24 text-white/10 sm:size-28" strokeWidth={1.2} />
        <div className="relative grid grid-cols-1 gap-5 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-8">
          <div className="flex items-center gap-4 lg:border-r lg:border-white/20 lg:pr-8">
            <span className="relative shrink-0">
              <ProfileArt seed={me?.avatarSeed ?? "me"} name={w.name} photoUrl={me?.photos[0]?.url} width={112} priority rounded="rounded-full" className="size-20 border-4 border-white/80 sm:size-28" />
              <Crown aria-hidden className="absolute -right-1 -top-3 size-7 rotate-12 fill-[#F2B84B] text-[#E9A93F]" />
            </span>
            <div>
              <p className="font-display text-2xl font-extrabold sm:text-3xl">{w.name}</p>
              {w.title ? <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-white/85">{w.title} <span aria-hidden>🪙</span></p> : null}
            </div>
          </div>
          <ul className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
            {stats(w).map(([emoji, text]) => (
              <li key={text} className="flex items-center gap-3 text-base font-bold sm:text-lg">
                <span aria-hidden className="text-xl sm:text-2xl">{emoji}</span> {text}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center sm:gap-3">
          <button type="button" onClick={() => void share(false)} className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-7 font-semibold text-accent-ink shadow-soft transition hover:bg-white/90">
            <Share2 className="size-4" /> Share my week
          </button>
          <button type="button" onClick={() => void share(true)} className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/60 px-7 font-semibold text-white transition hover:bg-white/10">
            <Download className="size-4" /> Save picture
          </button>
        </div>
      </section>

      <section aria-labelledby="glance-title">
        <h2 id="glance-title" className="section-title mb-3">Your week at a glance</h2>
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {glance.map((g) => {
            const GIcon = g.icon;
            return (
              <li key={g.title} className="flex items-start gap-3 rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft">
                <span aria-hidden className={`grid size-11 shrink-0 place-items-center rounded-full ${g.tone}`}>
                  <GIcon className="size-5" />
                </span>
                <div>
                  <p className="font-display font-bold text-ink">{g.title}</p>
                  <p className="mt-0.5 text-sm text-ink-muted">{g.body}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
