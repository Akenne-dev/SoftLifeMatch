"use client";

import { ArrowLeftRight, Check, ChevronDown, Dna, Gift, Heart, HeartHandshake, Loader2, MapPin, MessageCircle, Mic, Phone, RefreshCw, Share2, ShieldCheck, Sparkles, Users, Zap, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useQuery, type UseMutationExecute } from "urql";
import { Button } from "@/components/ui/button";
import { ProfileArt } from "@/components/ui/profile-art";
import { Switch } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { LoveDnaCompareQuery } from "@/graphql/documents/engage";
import type { LoveDnaQuery as LoveDnaData, SectionVisibility, UpdateLoveDnaPrivacyMutation, UpdateLoveDnaPrivacyMutationVariables } from "@/graphql/generated/graphql";
import { COMMUNICATION_LABEL, LOVE_LANGUAGE_LABEL } from "@/lib/constants";
import { cn } from "@/lib/utils";

type Result = NonNullable<LoveDnaData["myLoveDna"]>;

const LANGUAGE_ICON: Record<string, LucideIcon> = { WORDS: Heart, TIME: Users, SERVICE: HeartHandshake, GIFTS: Gift, TOUCH: Sparkles };
const COMMUNICATION_ICON: Record<string, LucideIcon> = { TEXTER: MessageCircle, CALLER: Phone, VOICE_NOTES: Mic, IN_PERSON: MapPin, MIX: Zap };

/** How each dimension sounds in a sentence, by its label. */
const LEANS: Record<string, string> = {
  "Calm & comfort": "a calm, steady connection",
  "Deep conversation": "emotional depth and real conversation",
  Romance: "affection and romance",
  Intentionality: "clear, consistent intentions",
  Adventure: "new experiences together",
  "Social energy": "a lively social life",
  Independence: "space to be yourselves",
};
const FEELS: Record<string, string> = {
  WORDS: "Kind words and honest appreciation",
  TIME: "Quality time with no distractions",
  SERVICE: "Small things done to make life easier",
  GIFTS: "Small, thoughtful gestures",
  TOUCH: "Hugs and physical affection",
};
const FEELS_BY_DIMENSION: Record<string, string> = {
  "Calm & comfort": "A sense of emotional safety and consistency",
  "Deep conversation": "Meaningful, unhurried conversations",
  Romance: "Little romantic surprises",
  Intentionality: "Knowing where you stand",
  Adventure: "Trying something new together",
  "Social energy": "Good times with friends around",
  Independence: "Room for your own life too",
};

/** A soft sunset over hills, drawn as vectors so it stays sharp. */
function SunsetArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 170" preserveAspectRatio="xMidYMid slice" aria-hidden className={cn("pointer-events-none select-none", className)}>
      <defs>
        <linearGradient id="ldna-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F7D4D8" stopOpacity="0" />
          <stop offset="0.6" stopColor="#F4C2C6" stopOpacity="0.7" />
          <stop offset="1" stopColor="#EFB3B8" />
        </linearGradient>
        <radialGradient id="ldna-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FCE2B0" />
          <stop offset="1" stopColor="#F6C27C" />
        </radialGradient>
      </defs>
      <rect width="600" height="170" fill="url(#ldna-sky)" />
      <circle cx="420" cy="70" r="34" fill="url(#ldna-sun)" opacity="0.9" />
      <path d="M0 120 C 120 80, 220 130, 330 100 C 430 72, 520 110, 600 90 V170 H0 Z" fill="#EBA2AE" opacity="0.55" />
      <path d="M0 145 C 140 110, 260 160, 380 128 C 470 104, 540 140, 600 126 V170 H0 Z" fill="#D9808F" opacity="0.5" />
      <g stroke="#B96A78" strokeWidth="2" strokeLinecap="round" opacity="0.7">
        <path d="M250 150 V100" />
        <path d="M250 112 L238 102 M250 122 L262 110 M250 132 L238 122 M250 140 L262 130" />
      </g>
      <g fill="#C97B88" opacity="0.6">
        <path d="M470 40 l6 -3 l6 3 l-6 -1 Z" />
        <path d="M500 30 l5 -2 l5 2 l-5 -1 Z" />
      </g>
    </svg>
  );
}

function ComparePanel({ matches, myTitle, me }: { matches: LoveDnaData["myMatches"]["nodes"]; myTitle: string; me: NonNullable<LoveDnaData["me"]>["profile"] }) {
  const people = matches.filter((m) => m.otherProfile);
  const [profileId, setProfileId] = useState(people[0]?.otherProfile?.id ?? "");
  const [{ data, fetching }] = useQuery({ query: LoveDnaCompareQuery, variables: { profileId }, pause: !profileId });
  const them = data?.profile;
  const cmp = data?.compatibilityExplanation;
  const sharedLine = cmp ? [...cmp.highlights].slice(0, 2).join(". ") + (cmp.highlights.length ? "." : "") : "";

  return (
    <section aria-labelledby="compare-title" className="grid grid-cols-1 gap-4 rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft sm:p-5 lg:grid-cols-[1fr_1.1fr_1.2fr] lg:items-center">
      <div className="flex items-start gap-3">
        <HeartHandshake aria-hidden className="mt-0.5 size-6 shrink-0 text-accent-ink" />
        <div>
          <h2 id="compare-title" className="section-title">Compare Love DNA</h2>
          <p className="mt-1 text-sm text-ink-muted">See how your Love DNA themes line up with someone else&apos;s. You can only compare when they share theirs with you.</p>
          {people.length > 1 ? (
            <label className="relative mt-3 block">
              <span className="sr-only">Compare with</span>
              <select aria-label="Compare with" value={profileId} onChange={(e) => setProfileId(e.target.value)} className="h-10 w-full appearance-none rounded-xl border border-ink/15 bg-surface pl-3 pr-9 text-sm text-ink outline-none focus:border-accent-strong">
                {people.map((m) => <option key={m.id} value={m.otherProfile!.id}>{m.otherProfile!.displayName}</option>)}
              </select>
              <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
            </label>
          ) : null}
        </div>
      </div>
      {people.length === 0 ? (
        <p className="rounded-2xl bg-canvas p-4 text-sm text-ink-muted lg:col-span-2">Once you connect with someone, you can compare your Love DNA here (if they share theirs).</p>
      ) : (
        <>
          <div className="flex items-center justify-center gap-3 rounded-2xl border border-ink/8 bg-surface/70 p-3">
            <div className="flex flex-col items-center gap-1 text-center">
              <ProfileArt seed={me?.avatarSeed ?? "me"} name={me?.displayName ?? "You"} photoUrl={me?.photos[0]?.url} width={72} rounded="rounded-full" className="size-16 sm:size-[72px]" />
              <span className="rounded-full bg-accent-soft/70 px-2.5 py-0.5 text-[11px] font-semibold leading-tight text-accent-ink">You<br />{myTitle}</span>
            </div>
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-coral/25 text-coral-deep">
              <ArrowLeftRight className="size-4" />
            </span>
            <div className="flex flex-col items-center gap-1 text-center">
              {them ? (
                <ProfileArt seed={them.avatarSeed} name={them.displayName} photoUrl={them.photos[0]?.url} width={72} rounded="rounded-full" className="size-16 sm:size-[72px]" />
              ) : (
                <span className="size-16 rounded-full bg-ink/8 sm:size-[72px]" />
              )}
              <span className="rounded-full bg-accent-soft/70 px-2.5 py-0.5 text-[11px] font-semibold leading-tight text-accent-ink">
                {them?.displayName ?? "…"}
                <br />
                {them?.loveDna?.title ?? (fetching ? "…" : "Not shared")}
              </span>
            </div>
          </div>
          <div className="space-y-2">
            {fetching && !data ? (
              <p className="flex items-center gap-2 text-sm text-ink-muted"><Loader2 className="size-4 animate-spin" /> Comparing…</p>
            ) : them && !them.loveDna ? (
              <p className="rounded-2xl bg-canvas p-3 text-sm text-ink-muted">{them.displayName} hasn&apos;t shared their Love DNA with you, so there&apos;s nothing to compare yet.</p>
            ) : cmp ? (
              <>
                <div className="flex items-start gap-2.5 rounded-2xl bg-success/8 p-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-success/15 text-success"><Check className="size-4" /></span>
                  <p className="text-sm text-ink"><span className="block font-semibold">Shared interests</span>{sharedLine || (cmp.sharedInterests.length ? `You both like ${cmp.sharedInterests.slice(0, 3).map((i) => i.name.toLowerCase()).join(", ")}.` : "Nothing obvious yet. That's what conversations are for.")}</p>
                </div>
                {cmp.differences.length ? (
                  <div className="flex items-start gap-2.5 rounded-2xl bg-accent-soft/50 p-3">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink"><Zap className="size-4" /></span>
                    <p className="text-sm text-ink"><span className="block font-semibold">Complementary differences</span>{cmp.differences.slice(0, 2).join(". ")}.</p>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}

export function LoveDnaResult({
  data,
  result,
  onChanged,
  onRetake,
  updatePrivacy,
}: {
  data: LoveDnaData;
  result: Result;
  onChanged: () => void;
  onRetake: () => void;
  updatePrivacy: UseMutationExecute<UpdateLoveDnaPrivacyMutation, UpdateLoveDnaPrivacyMutationVariables>;
}) {
  const [sharing, setSharing] = useState(false);
  const me = data.me?.profile;
  const privacy = data.me?.privacy;
  const dims = [...result.dimensions].sort((a, b) => b.score - a.score);
  const top = dims.slice(0, 2).map((d) => LEANS[d.label] ?? d.label.toLowerCase());
  const comm = result.communicationStyle ? COMMUNICATION_LABEL[result.communicationStyle] : null;
  const styleText = `You lean towards ${top.join(" and ")}. ${comm ? `You like to keep in touch ${comm === "A bit of everything" ? "in a bit of every way" : comm.toLowerCase().replace("texts", "by text").replace("phone calls", "with phone calls").replace("voice notes", "with voice notes")}. ` : ""}You're most at ease with someone who communicates openly and shows up reliably.`;
  const feels = [...new Set([...result.loveLanguages.map((l) => FEELS[l]).filter(Boolean), ...dims.slice(0, 2).map((d) => FEELS_BY_DIMENSION[d.label]).filter(Boolean)])].slice(0, 4) as string[];

  async function setPrivacy(visibility: SectionVisibility, sharePublicly: boolean) {
    const res = await updatePrivacy({ visibility, sharePublicly });
    if (res.error) toast.error(errorMessage(res.error));
    else onChanged();
    return !res.error;
  }

  async function share() {
    setSharing(true);
    try {
      // Sharing needs the link switched on; ask the server to switch it on if it isn't.
      if (!privacy?.shareLoveDnaPublicly) {
        const ok = await setPrivacy(privacy?.loveDnaVisibility ?? "EVERYONE", true);
        if (!ok) return;
      }
      const url = result.shareUrl ?? (typeof window !== "undefined" ? `${window.location.origin}/app/love-dna` : "");
      if (typeof navigator.share === "function") {
        await navigator.share({ title: `My Love DNA: ${result.title}`, url }).catch(() => undefined);
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied. Anyone with it can see your Love DNA card.");
      }
    } finally {
      setSharing(false);
    }
  }

  const chips = [
    ...result.loveLanguages.map((l) => ({ key: l, label: LOVE_LANGUAGE_LABEL[l] ?? l, icon: LANGUAGE_ICON[l] ?? Heart, tone: "bg-accent-soft/70 text-accent-ink" })),
    ...(result.communicationStyle ? [{ key: result.communicationStyle, label: COMMUNICATION_LABEL[result.communicationStyle], icon: COMMUNICATION_ICON[result.communicationStyle] ?? MessageCircle, tone: "bg-mint text-mint-deep" }] : []),
  ];

  const actions = (
    <>
      <Button variant="accent" className="h-11 w-full rounded-full px-7 sm:w-auto" onClick={share} disabled={sharing}>
        {sharing ? <Loader2 className="animate-spin" /> : <Share2 />} Share my Love DNA
      </Button>
      <Button variant="outline" className="h-11 w-full rounded-full border-accent-strong/30 px-7 text-accent-ink sm:w-auto" onClick={onRetake}>
        <RefreshCw /> Retake the quiz
      </Button>
    </>
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      <header>
        <p className="page-eyebrow">Love DNA</p>
        <h1 className="page-title mt-1 flex items-center gap-2">
          Your Love DNA <Dna aria-hidden className="size-6 text-[#E9A93F] sm:size-7" />
        </h1>
        <p className="page-lede mt-1.5 max-w-2xl">A playful self-portrait from your own answers. It&apos;s not a psychological test or a prediction.</p>
      </header>

      {/* The card */}
      <section aria-label={`${me?.displayName ?? "Your"}'s Love DNA`} data-mode="DATING" className="relative overflow-hidden rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-5 shadow-soft sm:p-6">
        <SunsetArt className="absolute inset-x-0 top-0 h-32 w-full opacity-80 lg:left-1/4 lg:h-40" />
        <div className="relative grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_1fr] lg:gap-8">
          <div className="text-center lg:text-left">
            <ProfileArt seed={me?.avatarSeed ?? "me"} name={me?.displayName ?? "You"} photoUrl={me?.photos[0]?.url} width={96} priority rounded="rounded-full" className="mx-auto size-20 border-4 border-surface shadow-soft sm:size-24 lg:mx-0" />
            <p className="mt-3 text-xs font-bold uppercase tracking-[0.16em] text-accent-ink">{me?.displayName ?? "Your"}&apos;s Love DNA</p>
            <h2 className="mt-1 font-display text-3xl font-extrabold leading-tight text-ink sm:text-4xl">{result.title}</h2>
            <p className="mt-2 italic text-ink/80">“{result.tagline}”</p>
            <p className="mt-3 text-sm leading-relaxed text-ink sm:text-base">{result.summary}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2 lg:justify-start">
              {chips.map((c) => {
                const ChipIcon = c.icon;
                return (
                  <span key={c.key} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold", c.tone)}>
                    <ChipIcon aria-hidden className="size-4" /> {c.label}
                  </span>
                );
              })}
            </div>
          </div>
          <ul aria-label="Your Love DNA themes" className="space-y-3.5 lg:pt-16">
            {dims.map((d) => (
              <li key={d.key}>
                <div className="flex justify-between text-sm font-semibold text-ink">
                  <span>{d.label}</span>
                  <span className="font-bold">{d.score}</span>
                </div>
                <div role="progressbar" aria-label={d.label} aria-valuenow={d.score} aria-valuemin={0} aria-valuemax={100} className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-ink/8">
                  <div className="h-full rounded-full bg-accent-strong" style={{ width: `${d.score}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative mt-5 flex flex-col gap-2 sm:hidden">{actions}</div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2">
        <section aria-labelledby="style-title" className="flex gap-3 rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft sm:p-5">
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-mint text-mint-deep"><Users className="size-5" /></span>
          <div>
            <h2 id="style-title" className="section-title">Your connection style</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{styleText}</p>
          </div>
        </section>
        <section aria-labelledby="feel-title" className="relative flex gap-3 overflow-hidden rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft sm:p-5">
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink"><Heart className="size-5" /></span>
          <div>
            <h2 id="feel-title" className="section-title">What makes you feel connected?</h2>
            <ul className="mt-2 space-y-1.5">
              {feels.map((f) => (
                <li key={f} className="flex items-center gap-2 text-sm text-ink">
                  <span aria-hidden className="grid size-4 shrink-0 place-items-center rounded-full bg-[#E9A93F] text-white"><Check className="size-3" strokeWidth={3} /></span> {f}
                </li>
              ))}
            </ul>
          </div>
          <Heart aria-hidden className="absolute -bottom-3 right-3 size-20 text-accent-strong/15" strokeWidth={1.2} />
        </section>
      </div>

      <section aria-labelledby="privacy-title" className="grid grid-cols-1 gap-4 rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft sm:p-5 md:grid-cols-[1.1fr_1fr_1fr] md:items-center">
        <div className="flex items-start gap-3">
          <ShieldCheck aria-hidden className="mt-0.5 size-6 shrink-0 text-accent-ink" />
          <div>
            <h2 id="privacy-title" className="section-title">Privacy &amp; sharing</h2>
            <p className="mt-1 text-sm text-ink-muted">Control who can see your Love DNA and whether others can view it via a link.</p>
          </div>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-ink">Who can see it?</span>
          <span className="relative block">
            <select
              aria-label="Love DNA visibility"
              value={privacy?.loveDnaVisibility ?? "EVERYONE"}
              onChange={(e) => void setPrivacy(e.target.value as SectionVisibility, privacy?.shareLoveDnaPublicly ?? false)}
              className="h-11 w-full appearance-none rounded-xl border border-ink/15 bg-surface pl-3.5 pr-9 text-sm text-ink outline-none focus:border-accent-strong"
            >
              <option value="EVERYONE">Everyone who can see my profile</option>
              <option value="CONNECTIONS">Only my connections</option>
              <option value="NOBODY">Only me</option>
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
          </span>
        </label>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-ink">Shareable link</p>
            <p className="text-xs text-ink-muted">Anyone with the link can see this card (your name and Love DNA only).</p>
          </div>
          <Switch
            checked={privacy?.shareLoveDnaPublicly ?? false}
            onCheckedChange={(v) => void setPrivacy(privacy?.loveDnaVisibility ?? "EVERYONE", v)}
            aria-label="Shareable link"
            className="data-[state=checked]:bg-success"
          />
        </div>
      </section>

      <div className="hidden justify-center gap-3 sm:flex">{actions}</div>

      <ComparePanel matches={data.myMatches.nodes} myTitle={result.title} me={me ?? null} />
    </div>
  );
}
