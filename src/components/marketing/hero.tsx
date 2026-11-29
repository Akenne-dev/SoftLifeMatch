"use client";

import { ArrowRight, BadgeCheck, Flag, Heart, Lock, ShieldCheck, Sparkles, Users, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Floating } from "./motion";
import { MockChatBubble, MockMatchToast, MockProfileCard, PhoneFrame, SampleLabel } from "./mockups";

const CARDS = [
  { name: "Amara", age: 25, city: "Lekki, Lagos", seed: "amara-1", intention: "Slow dating", mode: "DATING" as const, reasons: ["You both love Afrobeats and brunch", "You both prefer to take things slow"] },
  { name: "Femi", age: 26, city: "Bodija, Ibadan", seed: "femi-1", intention: "Activity partners", mode: "FRIENDSHIP" as const, reasons: ["You both love board games", "You're both looking for a game-night crew"] },
  { name: "Ngozi", age: 30, city: "Ikoyi, Lagos", seed: "ngozi-1", intention: "Open to possibilities", mode: "DATING" as const, reasons: ["You both love travel", "You enjoy the same activities"] },
];

function TypingDots() {
  return (
    <span className="inline-flex gap-1" aria-label="typing">
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-1.5 animate-bounce rounded-full bg-plum/40" style={{ animationDelay: `${i * 0.15}s` }} />
      ))}
    </span>
  );
}

function HeroMockup() {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<"DATING" | "FRIENDSHIP">("DATING");
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % CARDS.length), 3800);
    return () => clearInterval(t);
  }, [reduce]);
  const card = CARDS[index]!;

  return (
    <div className="relative mx-auto w-full max-w-[560px]" data-mode={mode}>
      <div className="absolute -left-6 top-10 size-64 rounded-full bg-coral/25 blur-3xl" aria-hidden />
      <div className="absolute -right-4 bottom-10 size-72 rounded-full bg-lavender/40 blur-3xl" aria-hidden />

      <PhoneFrame>
        <div className="flex items-center justify-between px-4 pb-2 pt-9">
          <p className="font-display text-lg font-extrabold text-plum">Discover</p>
          <div className="flex rounded-full bg-plum/6 p-0.5 text-[11px] font-bold" role="group" aria-label="Preview mode">
            {(["DATING", "FRIENDSHIP"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={cn("rounded-full px-2.5 py-1 transition-all", mode === m ? (m === "DATING" ? "bg-coral text-plum" : "bg-lavender text-plum") : "text-plum-muted")}
              >
                {m === "DATING" ? "Dating" : "Friends"}
              </button>
            ))}
          </div>
        </div>
        <div className="px-3">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={card.name} initial={{ opacity: 0, x: 40, rotate: 4 }} animate={{ opacity: 1, x: 0, rotate: 0 }} exit={reduce ? undefined : { opacity: 0, x: -60, rotate: -6 }} transition={{ duration: 0.45 }}>
              <MockProfileCard {...card} mode={mode === "FRIENDSHIP" ? "FRIENDSHIP" : card.mode} intention={mode === "FRIENDSHIP" ? "Friendship & activities" : card.intention} />
            </motion.div>
          </AnimatePresence>
          <div className="mt-3 flex justify-center gap-3">
            <span className="grid size-12 place-items-center rounded-full bg-white text-plum shadow-soft" aria-hidden>
              <X className="size-5" />
            </span>
            <span className={cn("grid size-12 place-items-center rounded-full text-white shadow-glow", mode === "DATING" ? "bg-coral-deep" : "bg-lavender-deep")} aria-hidden>
              {mode === "DATING" ? <Heart className="size-5" /> : <Users className="size-5" />}
            </span>
          </div>
        </div>
      </PhoneFrame>

      <Floating className="absolute -left-2 top-24 hidden w-64 sm:block" delay={0.5}>
        <MockMatchToast name="Amara" seed="amara-1" />
      </Floating>

      <Floating className="absolute -right-3 top-6 hidden w-56 sm:block" delay={1.2} distance={8}>
        <div className="rounded-2xl bg-white p-3.5 shadow-lift">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-lavender-deep">
            <Sparkles className="size-3.5" /> Daily Vibe Check
          </p>
          <p className="mt-1.5 text-sm font-bold text-plum">Beach date or rooftop dinner?</p>
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs font-semibold">
            <span className="rounded-xl bg-mint px-2 py-1.5 text-center text-mint-deep">Beach · 58%</span>
            <span className="rounded-xl bg-plum/5 px-2 py-1.5 text-center text-plum">Rooftop · 42%</span>
          </div>
        </div>
      </Floating>

      <Floating className="absolute -right-6 bottom-20 hidden w-60 space-y-2 sm:block" delay={2} distance={6}>
        <MockChatBubble side="them">Okay, important question: party jollof or home jollof?</MockChatBubble>
        <MockChatBubble side="me">Party jollof. Smoky bottom, no debate.</MockChatBubble>
        <div className="w-16 rounded-2xl rounded-bl-md bg-white px-3 py-2.5 shadow-soft">
          <TypingDots />
        </div>
      </Floating>

      <div className="mt-4 flex justify-center">
        <SampleLabel />
      </div>
    </div>
  );
}

const TRUST = [
  { icon: ShieldCheck, label: "Adults 18+ only" },
  { icon: BadgeCheck, label: "Photo verification" },
  { icon: Lock, label: "Exact location never shown" },
  { icon: Flag, label: "Report & block anytime" },
];

export function Hero() {
  return (
    <section className="relative overflow-hidden" aria-labelledby="hero-title">
      <div className="grain absolute inset-0 opacity-60" aria-hidden />
      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-10 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pb-28 lg:pt-16">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-plum/10 bg-white/70 px-3.5 py-1.5 text-xs font-semibold text-plum backdrop-blur">
            <span className="size-2 rounded-full bg-coral" aria-hidden /> Friendship · Activities · Dating · Something real
          </p>
          <h1 id="hero-title" className="mt-6 text-balance font-display text-[2.6rem] font-extrabold leading-[1.02] text-plum sm:text-6xl lg:text-[4.4rem]">
            Meet your people. <span className="text-coral">Catch feelings.</span> Make memories.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-plum-muted sm:text-xl">
            Whether you&apos;re looking for your next best friend, a partner for your next adventure, a little chemistry or something real, SoftLifeMatch helps you meet people who match your energy.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" variant="coral">
              <Link href="/signup">
                Find Your Vibe <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="#how-it-works">See How It Works</Link>
            </Button>
          </div>
          <p className="mt-3 text-sm text-plum-muted">Free to join. Web app, works on any phone. No app store needed.</p>
          <ul className="mt-10 grid max-w-lg grid-cols-2 gap-3">
            {TRUST.map(({ icon: I, label }) => (
              <li key={label} className="flex items-center gap-2 text-sm font-medium text-plum">
                <span className="grid size-8 place-items-center rounded-xl bg-white text-plum shadow-soft">
                  <I className="size-4" />
                </span>
                {label}
              </li>
            ))}
          </ul>
        </div>
        <HeroMockup />
      </div>
    </section>
  );
}
