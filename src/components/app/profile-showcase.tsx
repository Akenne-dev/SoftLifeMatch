"use client";

import {
  Award,
  Baby,
  BadgeCheck,
  BookOpen,
  Briefcase,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Church,
  Cigarette,
  Clapperboard,
  Coffee,
  Dna,
  Dumbbell,
  GraduationCap,
  Heart,
  HeartHandshake,
  Images,
  Languages,
  MapPin,
  MessageCircle,
  MessageSquareQuote,
  Mic,
  Music,
  Plus,
  ShieldCheck,
  Smile,
  Sparkles,
  Star,
  UserRound,
  Users,
  Wine,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { VerifiedTick } from "@/components/app/common";
import { ProfileCover } from "@/components/app/profile-cover";
import { ProfileNext } from "@/components/app/profile-next";
import { ProfileTotals } from "@/components/app/profile-totals";
import { VoicePlayer } from "@/components/app/voice-player";
import { Vouches } from "@/components/app/vouches";
import { Icon } from "@/components/ui/icon";
import { ProfileArt } from "@/components/ui/profile-art";
import type { ProfileQuery as ProfileData } from "@/graphql/generated/graphql";
import { COMMUNICATION_LABEL, CORE_VALUE_LABEL, ENERGY_LEVELS, GENDER_LABEL, INTENTION_INFO, LOVE_LANGUAGE_LABEL } from "@/lib/constants";
import { frameClass } from "@/lib/softcash";
import { cn } from "@/lib/utils";

type FullProfile = NonNullable<ProfileData["profile"]>;
export type ShowcaseProfile = Omit<FullProfile, "vibeAnswers"> & { vibeAnswers?: FullProfile["vibeAnswers"] };

/** Friendly wording for each lifestyle answer, with an icon. */
const LIFESTYLE_CHIP: Record<string, { icon: LucideIcon; text: Record<string, string> }> = {
  smoking: { icon: Cigarette, text: { Never: "Non-smoker", Sometimes: "Smokes sometimes", Regularly: "Smoker" } },
  drinking: { icon: Wine, text: { Never: "Doesn't drink", Socially: "Social drinker", Often: "Drinks often" } },
  workout: { icon: Dumbbell, text: { "Most days": "Active lifestyle", Sometimes: "Works out sometimes", Rarely: "Rarely works out" } },
  children: { icon: Baby, text: { "Want someday": "Wants kids someday", "Have kids": "Has kids", "Don't want": "Doesn't want kids", "Not sure": "Not sure about kids" } },
  faith: { icon: Church, text: { "Very important": "Faith matters a lot", "Somewhat important": "Faith matters", "Not important": "Faith: not important" } },
};
const PROMPT_ICONS = [Clapperboard, Music, Heart, Coffee, Sparkles, Smile];

/** A card on the profile. On phones it folds shut behind its title; on wider screens it is always open. */
function Panel({
  id,
  icon: PanelIcon,
  title,
  action,
  collapsible = true,
  className,
  children,
}: {
  id: string;
  icon: LucideIcon;
  title: ReactNode;
  action?: ReactNode;
  collapsible?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section aria-labelledby={`${id}-title`} className={cn("rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-4 shadow-soft sm:p-5", className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={`${id}-title`} className="flex min-w-0 items-center gap-2.5 font-display text-base font-bold text-ink sm:text-lg">
          <PanelIcon aria-hidden className="size-5 shrink-0 text-accent-ink" /> {title}
        </h2>
        <div className="flex shrink-0 items-center gap-2">
          {action ? <span className={cn(collapsible && "max-lg:hidden")}>{action}</span> : null}
          {collapsible ? (
            <button type="button" aria-expanded={open} aria-controls={`${id}-body`} aria-label={`${open ? "Hide" : "Show"} ${typeof title === "string" ? title : "section"}`} onClick={() => setOpen((o) => !o)} className="grid size-8 place-items-center rounded-full text-ink-muted hover:bg-ink/5 lg:hidden">
              <ChevronDown className={cn("size-5 transition", open && "rotate-180")} />
            </button>
          ) : null}
        </div>
      </div>
      <div id={`${id}-body`} className={cn("mt-3", collapsible && !open && "max-lg:hidden")}>
        {children}
      </div>
    </section>
  );
}

function Pill({ icon: PillIcon, children, className }: { icon?: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-surface/80 px-3 py-1.5 text-xs font-semibold text-ink shadow-soft sm:text-sm", className)}>
      {PillIcon ? <PillIcon aria-hidden className="size-4 shrink-0 text-accent-ink" /> : null}
      {children}
    </span>
  );
}

const COMPLETION_PARTS: { label: string; needs: string[] }[] = [
  { label: "Basic details", needs: ["Write a short bio", "Add your city", "Share how you like to communicate", "Share what you're looking for"] },
  { label: "Photos", needs: ["Add a photo"] },
  { label: "Interests", needs: ["Pick at least 3 interests"] },
  { label: "Prompts", needs: ["Answer 2 profile prompts"] },
];

function Completion({ percent, missing, photos }: { percent: number; missing: string[]; photos: number }) {
  return (
    <div className="rounded-2xl border border-ink/8 bg-surface/70 p-4 shadow-soft">
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="text-accent-ink">Profile completion</span>
        <span className="text-ink">{percent}%</span>
      </div>
      <div role="progressbar" aria-label="Profile completion" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-2 overflow-hidden rounded-full bg-ink/8">
        <div className="h-full rounded-full bg-success" style={{ width: `${percent}%` }} />
      </div>
      <ul className="mt-3 space-y-1 text-xs text-ink-muted max-lg:hidden">
        {COMPLETION_PARTS.map((part) => {
          const done = !part.needs.some((n) => missing.includes(n));
          return (
            <li key={part.label} className="flex items-center gap-2">
              <span className={cn("grid size-4 place-items-center rounded-full", done ? "bg-success text-white" : "border border-ink/25")}>{done ? <Check className="size-3" strokeWidth={3} /> : null}</span>
              {part.label}
              {part.label === "Photos" ? ` (${photos})` : ""}
            </li>
          );
        })}
      </ul>
      {missing.length ? (
        <div className="mt-3">
          <ProfileNext missing={missing} max={3} />
        </div>
      ) : null}
    </div>
  );
}

export function ProfileShowcase({
  p,
  actions,
  completion,
  editHref,
  canVouch = false,
  onChanged,
  totalsLike,
}: {
  p: ShowcaseProfile;
  /** Buttons beside the name: "Edit profile" on your own, connect buttons on someone else's. */
  actions?: ReactNode;
  completion?: { percent: number; missing: string[] };
  /** Where your own "add photos" and camera buttons lead. Only for your own profile. */
  editHref?: (tab: string) => string;
  canVouch?: boolean;
  onChanged: () => void;
  totalsLike?: Parameters<typeof ProfileTotals>[0]["like"];
}) {
  const [allInterests, setAllInterests] = useState(false);
  const own = Boolean(editHref);
  const intention = p.intentions[0];
  const groups = [...p.interests.reduce((m, i) => m.set(i.category, [...(m.get(i.category) ?? []), i]), new Map<string, typeof p.interests>()).entries()];
  const shownGroups = allInterests ? groups : groups.slice(0, 3);
  const facts: { icon: LucideIcon; text: string }[] = [
    ...(p.occupation ? [{ icon: Briefcase, text: p.occupation }] : []),
    ...(p.education ? [{ icon: GraduationCap, text: p.education }] : []),
    ...(p.gender ? [{ icon: UserRound, text: p.gender === "OTHER" && p.genderLabel ? p.genderLabel : GENDER_LABEL[p.gender] }] : []),
    ...(p.pronouns ? [{ icon: MessageSquareQuote, text: p.pronouns }] : []),
  ];
  const lifestyle = p.lifestyle.map((l) => {
    const chip = LIFESTYLE_CHIP[l.key];
    return { key: l.key, icon: chip?.icon ?? Star, text: chip?.text[l.value] ?? l.value };
  });

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Cover, picture, name */}
      <section aria-label={`${p.displayName}'s profile`} className="overflow-hidden rounded-[var(--radius-card)] border border-ink/8 theme-ivory shadow-soft">
        <ProfileCover className="h-32 w-full sm:h-44 lg:h-48" />
        <div className="relative px-4 pb-5 sm:px-6 lg:flex lg:items-start lg:gap-6">
          <div className="relative mx-auto -mt-20 w-fit shrink-0 sm:-mt-24 lg:mx-0 lg:-mt-24">
            <ProfileArt seed={p.avatarSeed} name={p.displayName} photoUrl={p.photos[0]?.url} rounded="rounded-full" className={cn("size-36 border-4 border-surface text-4xl shadow-lift sm:size-44 lg:size-48", frameClass(p.frame))} />
            {own ? (
              <Link href={editHref!("photos")} aria-label="Change profile picture" className="absolute bottom-2 right-2 grid size-10 place-items-center rounded-full border-2 border-surface bg-surface text-accent-ink shadow-soft transition hover:bg-accent-soft">
                <Camera className="size-5" />
              </Link>
            ) : null}
          </div>
          <div className="mt-2 min-w-0 flex-1 text-center lg:mt-4 lg:text-left">
            <h1 className="flex items-center justify-center gap-2 font-display text-3xl font-extrabold text-ink sm:text-4xl lg:justify-start">
              <span className="truncate">{p.displayName}</span> <VerifiedTick verified={p.isPhotoVerified} className="[&_svg]:size-6" />
            </h1>
            <p className="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm text-ink-muted lg:justify-start">
              {p.age ? (
                <span className="flex items-center gap-1.5">
                  <CalendarDays aria-hidden className="size-4" /> {p.age}
                </span>
              ) : null}
              {p.city ? (
                <span className="flex items-center gap-1.5">
                  <MapPin aria-hidden className="size-4" /> {p.city}
                </span>
              ) : null}
              {p.lastActiveLabel && !own ? <span className="font-semibold text-success">{p.lastActiveLabel}</span> : null}
            </p>
            {p.bio ? <p className="mx-auto mt-2 line-clamp-3 max-w-xl text-sm text-ink lg:mx-0 lg:line-clamp-2">{p.bio}</p> : null}
            <div className="mt-3 flex flex-wrap justify-center gap-2 lg:justify-start">
              {p.datingEnabled ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-coral/20 px-3 py-1 text-xs font-semibold text-coral-deep sm:text-sm">
                  <Heart aria-hidden className="size-4" /> Dating
                </span>
              ) : null}
              {p.friendshipEnabled ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-mint px-3 py-1 text-xs font-semibold text-mint-deep sm:text-sm">
                  <Users aria-hidden className="size-4" /> Friends
                </span>
              ) : null}
              {intention ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-notice px-3 py-1 text-xs font-semibold text-notice-ink sm:text-sm">
                  <Sparkles aria-hidden className="size-4" /> {INTENTION_INFO[intention].label}
                </span>
              ) : null}
              {p.softCashTitle ? <span className="inline-flex items-center rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-ink sm:text-sm">{p.softCashTitle}</span> : null}
              {p.mood ? <span className="inline-flex items-center rounded-full bg-ink/5 px-3 py-1 text-xs font-semibold text-ink sm:text-sm">{p.mood}</span> : null}
            </div>
            <div className="mt-3 flex justify-center lg:justify-start">
              <ProfileTotals likes={p.likeCount} gifts={p.giftsReceivedCount} like={totalsLike} />
            </div>
          </div>
          <div className="mt-4 space-y-3 lg:mt-4 lg:w-72 lg:shrink-0">
            {actions}
            {completion ? <Completion percent={completion.percent} missing={completion.missing} photos={p.photos.length} /> : null}
          </div>
        </div>
      </section>

      {/* On phones the column wrappers disappear and `order` sets the sequence. */}
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2 lg:items-start">
        <div className="contents lg:flex lg:flex-col lg:gap-5">
          <Panel
            id="show-photos"
            icon={Images}
            title={`${own ? "My photos" : "Photos"} (${p.photos.length})`}
            collapsible={false}
            className="order-1"
            action={
              own && p.photos.length < 6 ? (
                <Link href={editHref!("photos")} className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-ink hover:brightness-95">
                  <Plus className="size-3.5" /> Add photos
                </Link>
              ) : undefined
            }
          >
            {p.photos.length ? (
              <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:grid lg:grid-cols-5 lg:overflow-visible">
                {p.photos.map((ph, i) => (
                  <li key={ph.id} className={cn("relative w-28 shrink-0 sm:w-32 lg:w-auto", i >= 5 && "lg:hidden")}>
                    <ProfileArt seed={ph.avatarSeed} name={p.displayName} photoUrl={ph.url} rounded="rounded-xl" className="aspect-[3/4] w-full text-xl" showInitials={false} />
                    {i === 4 && p.photos.length > 5 ? (
                      <span aria-hidden className="absolute inset-0 hidden place-items-center rounded-xl bg-ink/45 font-display text-xl font-bold text-white lg:grid">+{p.photos.length - 5}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-muted">No photos yet.</p>
            )}
          </Panel>

          {p.voiceIntroUrl || own ? (
            <Panel id="show-voice" icon={Mic} title="Voice intro" collapsible={false} className="order-2">
              {p.voiceIntroUrl ? (
                <>
                  <p className="-mt-1 mb-2 text-xs text-ink-muted">Hear a quick intro from {own ? "you" : p.displayName}.</p>
                  <VoicePlayer url={p.voiceIntroUrl} name={p.displayName} />
                </>
              ) : (
                <p className="text-sm text-ink-muted">
                  No voice intro yet.{" "}
                  <Link href={editHref!("photos")} className="font-semibold text-accent-ink hover:underline">
                    Record a 10-second hello
                  </Link>
                </p>
              )}
            </Panel>
          ) : null}

          <Panel id="show-about" icon={UserRound} title="About me" className="order-3">
            {p.bio ? <p className="whitespace-pre-line text-sm leading-relaxed text-ink">{p.bio}</p> : <p className="text-sm text-ink-muted">{own ? "Add a short bio so people get to know you." : "No bio yet."}</p>}
            {facts.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {facts.map((f) => (
                  <Pill key={f.text} icon={f.icon}>
                    {f.text}
                  </Pill>
                ))}
              </div>
            ) : null}
            {p.coreValues.length ? <p className="mt-3 text-sm text-ink-muted">I value {p.coreValues.map((v) => (CORE_VALUE_LABEL[v] ?? v).toLowerCase()).join(", ")}.</p> : null}
          </Panel>

          <Panel id="show-looking" icon={Heart} title="What I'm looking for" className="order-5">
            <div className="flex items-start gap-4">
              <div className="min-w-0 flex-1 space-y-1.5 text-sm">
                {p.intentions.length ? (
                  <p className="text-ink">
                    <span className="font-semibold">{p.intentions.map((i) => INTENTION_INFO[i].label).join(" · ")}</span>
                    {intention ? <span className="text-ink-muted">: {INTENTION_INFO[intention].description}</span> : null}
                  </p>
                ) : (
                  <p className="text-ink-muted">Not shared yet.</p>
                )}
                {p.energyLevels.length ? (
                  <p className="text-ink-muted">
                    Connection energy: <span className="font-semibold text-ink">{p.energyLevels.map((l) => ENERGY_LEVELS[l - 1]?.label).join(" · ")}</span>
                  </p>
                ) : null}
              </div>
              <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-strong max-sm:hidden">
                <HeartHandshake className="size-7" strokeWidth={1.6} />
              </span>
            </div>
          </Panel>

          {lifestyle.length || p.communicationStyle || p.loveLanguages.length ? (
            <Panel id="show-lifestyle" icon={Sparkles} title="Lifestyle & preferences" className="order-6">
              <div className="flex flex-wrap gap-2">
                {lifestyle.map((l) => (
                  <Pill key={l.key} icon={l.icon}>
                    {l.text}
                  </Pill>
                ))}
                {p.communicationStyle ? <Pill icon={MessageCircle}>Prefers {COMMUNICATION_LABEL[p.communicationStyle].toLowerCase()}</Pill> : null}
                {p.loveLanguages.map((l) => (
                  <Pill key={l} icon={Languages}>
                    {LOVE_LANGUAGE_LABEL[l] ?? l}
                  </Pill>
                ))}
              </div>
            </Panel>
          ) : null}
        </div>

        <div className="contents lg:flex lg:flex-col lg:gap-5">
          <Panel
            id="show-interests"
            icon={Star}
            title="Interests"
            className="order-4"
            action={
              groups.length > 3 ? (
                <button type="button" onClick={() => setAllInterests((v) => !v)} className="inline-flex items-center gap-1 text-sm font-semibold text-ink hover:underline">
                  {allInterests ? "Show less" : "See all"} <ChevronRight className={cn("size-4 transition", allInterests && "rotate-90")} />
                </button>
              ) : undefined
            }
          >
            {groups.length ? (
              <div className="space-y-3">
                {(groups.length > 3 ? shownGroups : groups).map(([cat, list]) => (
                  <div key={cat}>
                    <p className="mb-1.5 text-xs font-bold text-ink">{cat}</p>
                    <div className="flex flex-wrap gap-2">
                      {list.map((i) => (
                        <Pill key={i.id}>
                          <Icon name={i.icon} className="size-4 text-accent-ink" /> {i.name}
                        </Pill>
                      ))}
                    </div>
                  </div>
                ))}
                {groups.length > 3 ? (
                  <button type="button" onClick={() => setAllInterests((v) => !v)} className="text-sm font-semibold text-accent-ink lg:hidden">
                    {allInterests ? "Show less" : `See all ${p.interests.length}`}
                  </button>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-ink-muted">No interests yet.</p>
            )}
          </Panel>

          <Panel id="show-prompts" icon={MessageCircle} title="Profile prompts" className="order-7">
            {p.prompts.length ? (
              <ul className="space-y-2.5">
                {p.prompts.map((pr, i) => {
                  const PromptIcon = PROMPT_ICONS[i % PROMPT_ICONS.length]!;
                  return (
                    <li key={pr.key} className="flex items-start gap-3 rounded-2xl border border-ink/8 bg-surface/70 p-3">
                      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">
                        <PromptIcon className="size-5" />
                      </span>
                      <div className="min-w-0 wrap-anywhere">
                        <p className="text-xs font-bold text-ink">{pr.prompt}</p>
                        <p className="mt-0.5 text-sm text-ink-muted">{pr.answer}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-ink-muted">No prompts answered yet.</p>
            )}
          </Panel>

          <Panel id="show-vouches" icon={ShieldCheck} title="Community vouches & badges" className="order-8">
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {p.isPhotoVerified ? (
                <li className="flex flex-col items-center gap-1 rounded-2xl border border-ink/8 bg-surface/70 p-2.5 text-center text-xs font-semibold text-ink">
                  <BadgeCheck aria-hidden className="size-7 text-verified" /> Verified
                </li>
              ) : null}
              {p.badges.filter((b) => !/verif/i.test(b.key)).map((b) => (
                <li key={b.key} className="flex flex-col items-center gap-1 rounded-2xl border border-ink/8 bg-surface/70 p-2.5 text-center text-xs font-semibold text-ink">
                  <Award aria-hidden className="size-7 text-[#E9A93F]" /> {b.title}
                </li>
              ))}
              {p.vouchCount ? (
                <li className="flex flex-col items-center gap-1 rounded-2xl border border-ink/8 bg-surface/70 p-2.5 text-center text-xs font-semibold text-ink">
                  <Star aria-hidden className="size-7 fill-[#F4C14E] text-[#E9A93F]" /> {p.vouchCount === 1 ? "1 vouch" : `${p.vouchCount} vouches`}
                </li>
              ) : null}
            </ul>
            <div className="mt-4">
              <Vouches vouches={p.vouches} name={p.displayName} subjectId={p.id} isMe={p.isMe} canVouch={canVouch} onChanged={onChanged} />
            </div>
            {!p.isPhotoVerified && !p.badges.length && !p.vouches.length && !canVouch ? <p className="text-sm text-ink-muted">No vouches or badges yet.</p> : null}
          </Panel>

          {p.loveDna ? (
            <Panel id="show-dna" icon={Dna} title={`Love DNA: ${p.loveDna.title}`} className="order-9">
              <p className="text-sm italic text-ink-muted">“{p.loveDna.tagline}”</p>
              <div className="mt-3 space-y-2">
                {p.loveDna.dimensions
                  .slice()
                  .sort((a, b) => b.score - a.score)
                  .slice(0, 4)
                  .map((d) => (
                    <div key={d.key}>
                      <div className="flex justify-between text-xs font-semibold text-ink">
                        <span>{d.label}</span>
                        <span>{d.score}</span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-ink/8">
                        <div className="h-full rounded-full bg-accent-strong" style={{ width: `${d.score}%` }} />
                      </div>
                    </div>
                  ))}
              </div>
            </Panel>
          ) : null}

          {p.vibeAnswers?.length ? (
            <Panel id="show-vibe" icon={BookOpen} title="Vibe Check answers" className="order-10">
              <ul className="space-y-2 text-sm">
                {p.vibeAnswers.map((v) => {
                  const theirs = v.choice === "A" ? v.question.optionA : v.question.optionB;
                  const same = !p.isMe && v.question.myChoice === v.choice;
                  return (
                    <li key={v.question.id} className="flex items-center justify-between gap-3 rounded-xl bg-canvas px-3 py-2">
                      <span className="text-ink-muted">{v.question.prompt}</span>
                      <span className={cn("shrink-0 font-semibold", same ? "text-success" : "text-ink")}>
                        {theirs}
                        {same ? " · same as you" : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
