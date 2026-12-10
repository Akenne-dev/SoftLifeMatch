import { ArrowRight, CirclePlay, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DoodleHeart, Photo, scaleFor, Sparks } from "./design";
import { HeroCarousel } from "./hero-carousel";
import { ACTIVITIES, ACTIVITY_CHIPS, BANNER, DATING, FRIENDS, HIGHLIGHTS, REASONS, REASONS_HEADING, TRUST } from "./landing-content";

/** The phone design: its screen runs from x 55 to 832, and the hero starts at y 212. */
const WIDTH = 777;

function Hero() {
  const { u, at, type } = scaleFor(WIDTH, 55, 212);
  const button = "flex items-center justify-center whitespace-nowrap rounded-full font-bold transition";
  return (
    <HeroCarousel>
      <DoodleHeart style={at(698, 300, 58, 54)} className="text-[#fbc766]" />
      <Sparks style={at(758, 296, 36, 40)} className="text-[#fbc766]" />

      <p className="flex items-center whitespace-nowrap rounded-full border border-white/25 bg-white/5 font-medium" style={{ ...at(89, 262, 403, 54), ...type(24), paddingLeft: u(27), gap: u(16) }}>
        <span className="rounded-full bg-[#fbc766]" style={{ width: u(16), height: u(16) }} aria-hidden />
        Friendship · Dating · Activities
      </p>
      <h1 className="whitespace-nowrap font-display font-extrabold tracking-tight [text-shadow:0_2px_14px_rgb(60_9_16/0.65)]" style={{ ...at(90, 340), ...type(51, 56.4) }}>
        Meet your
        <br />
        people.
        <br />
        <span className="text-[#fbc766]">Catch feelings.</span>
        <br />
        Make
        <br />
        memories.
      </h1>
      <p className="whitespace-nowrap text-[#fbeae4]" style={{ ...at(90, 648), ...type(25, 33.5) }}>
        A social discovery platform
        <br />
        for friendships, activity
        <br />
        partners, casual dating,
        <br />
        slow dating and
        <br />
        meaningful relationships.
      </p>
      <Link href="/signup" draggable={false} className={cn(button, "bg-[#fbc766] text-[#3a0a16]")} style={{ ...at(88, 855, 312, 76), ...type(26), gap: u(18) }}>
        Find Your Vibe <ArrowRight style={{ width: u(30), height: u(30) }} />
      </Link>
      <Link href="#how-it-works" draggable={false} className={cn(button, "border border-[#c0304f]")} style={{ ...at(88, 946, 312, 74), ...type(25), gap: u(16) }}>
        <CirclePlay style={{ width: u(36), height: u(36) }} strokeWidth={1.7} /> See How It Works
      </Link>

    </HeroCarousel>
  );
}

/* Below the opening, the same sections as the wide layout, stacked for a narrow screen. */

function Band({ className, children, label }: { className: string; children: ReactNode; label?: string }) {
  return (
    <section aria-label={label} className={cn("px-5 py-9 text-[#2b0a12]", className)}>
      <div className="mx-auto max-w-[520px]">{children}</div>
    </section>
  );
}

const heading = "font-display text-[2rem] font-extrabold leading-[1.08] tracking-tight";

function Button({ children, tone = "wine", className }: { children: ReactNode; tone?: "wine" | "green" | "gold"; className?: string }) {
  const tones = { wine: "bg-[#740c2c] text-white", green: "bg-[#1d3b1c] text-white", gold: "bg-[#fbc766] text-[#3a0a16]" };
  return (
    <Link href="/signup" className={cn("inline-flex min-h-12 items-center gap-3 rounded-full px-7 text-[15px] font-bold", tones[tone], className)}>
      {children} <ArrowRight className="size-4" />
    </Link>
  );
}

const photoShape = "relative mt-6 aspect-[7/6] w-full rounded-[1.5rem] rounded-tl-[6rem]";

function Highlights() {
  return (
    <Band className="bg-[#fdf1e7]" label="What you can do">
      <ul className="grid grid-cols-2 gap-x-4 gap-y-7">
        {HIGHLIGHTS.map(({ icon: Icon, title, lines }) => (
          <li key={title}>
            <span className="grid size-12 place-items-center rounded-xl bg-[#fbe2dc] text-[#8a1232]" aria-hidden>
              <Icon className="size-6" strokeWidth={1.8} />
            </span>
            <h2 className="mt-3 font-display text-lg font-bold">{title}</h2>
            <p className="mt-1 text-sm leading-relaxed">{lines.join(" ")}</p>
          </li>
        ))}
      </ul>
    </Band>
  );
}

function DatingAndFriends() {
  return (
    <>
      <Band className="bg-[#fadcd9]">
        <h2 className={cn(heading, "text-[#740c2c]")}>
          {DATING.heading.join(" ")} <DoodleHeart style={{ width: 30, height: 28 }} className="inline align-top text-[#a8213f]" />
        </h2>
        <p className="mb-5 mt-3 leading-relaxed">{DATING.lines.join(" ")}</p>
        <Button>{DATING.cta}</Button>
        <Photo {...DATING.photo} sizes="95vw" className={cn(photoShape, "aspect-[4/5] rounded-br-sm")} />
      </Band>
      <Band className="bg-[#e2e7d5]">
        <h2 className={cn(heading, "text-[#1d3b1c]")}>
          {FRIENDS.heading.join(" ")} <Sparks style={{ width: 26, height: 29 }} className="inline align-top text-[#a8213f]" />
        </h2>
        <p className="mb-5 mt-3 leading-relaxed">{FRIENDS.lines.join(" ")}</p>
        <Button tone="green">{FRIENDS.cta}</Button>
        <Photo {...FRIENDS.photo} sizes="95vw" className={photoShape} />
      </Band>
    </>
  );
}

function DoMore() {
  return (
    <Band className="bg-[#fcf0e6]">
      <h2 className={cn(heading, "text-[#740c2c]")}>
        {ACTIVITIES.heading.join(" ")} <Users className="inline size-8 align-top text-[#8a1232]" strokeWidth={1.7} aria-hidden />
      </h2>
      <p className="mb-5 mt-3 leading-relaxed">{ACTIVITIES.lines.join(" ")}</p>
      <Button>{ACTIVITIES.cta}</Button>
      <Photo {...ACTIVITIES.photo} sizes="95vw" className="relative mt-6 aspect-[16/10] w-full rounded-[1.5rem] rounded-br-[4rem] rounded-tl-[4rem]" />
      <ul className="mt-4 flex flex-wrap justify-center gap-2.5">
        {ACTIVITY_CHIPS.map(({ icon: Icon, label, tone }) => (
          <li key={label} className={cn("flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold shadow-sm", tone)}>
            <Icon className="size-4" /> {label}
          </li>
        ))}
      </ul>
    </Band>
  );
}

function Reasons() {
  return (
    <Band className="bg-[#fadbd8]">
      <h2 className={heading}>
        {REASONS_HEADING.join(" ")} <DoodleHeart style={{ width: 30, height: 28 }} className="inline align-top text-[#a8213f]" />
      </h2>
      <ul className="mt-6 space-y-3">
        {REASONS.map(({ icon: Icon, lines, footer }) => (
          <li key={footer} className="flex gap-4 rounded-2xl bg-[#fdf0ea] p-4 shadow-sm">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[#fbdcdb] text-[#740c2c]" aria-hidden>
              <Icon className="size-6" strokeWidth={1.8} />
            </span>
            <div>
              <p className="text-sm leading-relaxed">{lines.join(" ")}</p>
              <p className="mt-2 text-sm font-bold text-[#5a0a1f]">— {footer}</p>
            </div>
          </li>
        ))}
      </ul>
    </Band>
  );
}

function Trust() {
  return (
    <Band className="bg-[#fcf0e6]">
      <span className="grid size-12 place-items-center rounded-xl bg-[#fbe0d2] text-[#8a1232]" aria-hidden>
        <ShieldCheck className="size-7" strokeWidth={1.8} />
      </span>
      <h2 className={cn(heading, "mt-3")}>{TRUST.heading.join(" ")}</h2>
      <p className="mt-3 leading-relaxed">{TRUST.lines.join(" ")}</p>
      <ul className="mt-6 space-y-4">
        {TRUST.items.map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fde9d0] text-[#9a5a17]" aria-hidden>
              <Icon className="size-5" />
            </span>
            <div>
              <h3 className="font-display font-bold">{title}</h3>
              <p className="text-sm">{body}</p>
            </div>
          </li>
        ))}
      </ul>
      <Photo {...TRUST.photo} sizes="95vw" className="relative mt-6 aspect-[4/3] w-full rounded-[1.75rem] rounded-tl-[4rem]" />
    </Band>
  );
}

function ReadyBanner() {
  return (
    <div className="bg-[#fcf0e6] px-4 pb-8">
      <section className="mx-auto max-w-[520px] rounded-[1.9rem] bg-[linear-gradient(140deg,#5c0b1f,#6a1126_55%,#56091d)] px-6 py-8 text-center text-[#fff6ee]">
        <h2 className={heading}>
          {BANNER.heading} <Sparks style={{ width: 24, height: 27 }} className="inline align-top text-[#fbc766]" />
        </h2>
        <p className="mb-6 mt-3 leading-relaxed">{BANNER.body}</p>
        <Button tone="gold">{BANNER.cta}</Button>
      </section>
    </div>
  );
}

/** The phone and small-tablet layout. */
export function LandingMobile() {
  return (
    <div className="lg:hidden">
      <div className="bg-[#fdf1e7]">
        <div className="mx-auto max-w-[560px] [container-type:inline-size]">
          <Hero />
        </div>
      </div>
      <Highlights />
      <DatingAndFriends />
      <DoMore />
      <Reasons />
      <Trust />
      <ReadyBanner />
    </div>
  );
}
