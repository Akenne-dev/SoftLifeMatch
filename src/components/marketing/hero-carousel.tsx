"use client";

import { BadgeCheck, Heart, MapPin, Pause, Play } from "lucide-react";
import Image from "next/image";
import { useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { scaleFor, Sparks } from "./design";
import { HERO_SLIDES, type HeroSlide, type SlideCard } from "./hero-slides";

/** How long each slide stays while playing. */
const SLIDE_MS = 5500;
/** A sideways drag at least this long (in CSS pixels) changes the slide. */
const SWIPE_PX = 40;

/** The phone design's coordinates: its screen starts at x 55, the hero at y 212. */
const { u, at, type } = scaleFor(777, 55, 212);

/** A browser condition that can change while the page is open. */
function useBrowser(subscribe: (change: () => void) => () => void, read: () => boolean): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
const watchMotion = (change: () => void) => {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};
const readMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const watchVisibility = (change: () => void) => {
  document.addEventListener("visibilitychange", change);
  return () => document.removeEventListener("visibilitychange", change);
};
const readHidden = () => document.visibilityState === "hidden";

function Card({ card, x, y, turn, z, eager }: { card: SlideCard; x: number; y: number; turn: number; z: number; eager: boolean }) {
  const frame = { ...at(x, y, 186, 246), borderRadius: u(20), border: `${u(4)} solid #fdf0ea`, rotate: `${turn}deg`, zIndex: z };
  const shadow = "overflow-hidden shadow-[0_12px_28px_-10px_rgb(0_0_0/0.6)]";
  if (card.kind === "note") {
    const Icon = card.icon;
    return (
      <div className={cn(shadow, "flex flex-col items-center justify-center bg-[#fdf0ea] text-center text-[#2b0a12]")} style={{ ...frame, gap: u(14), padding: u(10) }}>
        <span className="grid place-items-center rounded-full bg-[#fbdcdb] text-[#8a1232]" style={{ width: u(70), height: u(70) }} aria-hidden>
          <Icon style={{ width: u(36), height: u(36) }} />
        </span>
        <p className="font-bold" style={type(24, 28)}>
          {card.title}
        </p>
        <p style={type(19, 23)}>{card.place}</p>
      </div>
    );
  }
  const person = card.kind === "person";
  return (
    <div className={shadow} style={frame}>
      <Image src={`/images/landing/${card.photo}.webp`} alt="" fill sizes={person ? "25vw" : "50vw"} unoptimized loading={eager ? "eager" : "lazy"} draggable={false} className="object-cover" />
      <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 to-transparent" style={{ height: u(120) }} />
      <p className="absolute flex items-center whitespace-nowrap font-bold" style={{ left: u(14), bottom: u(36), ...type(person ? 22 : 19, 28), gap: u(6) }}>
        {card.title}
        {person ? <BadgeCheck className="fill-[#e0335a] text-white" style={{ width: u(20), height: u(20) }} aria-label="Verified" /> : null}
      </p>
      <p className="absolute flex items-center whitespace-nowrap" style={{ left: u(14), bottom: u(10), ...type(19, 24), gap: u(5) }}>
        <MapPin style={{ width: u(18), height: u(18) }} /> {card.place}
      </p>
      {person ? (
        <span className="absolute grid place-items-center rounded-full bg-white text-[#e0335a]" style={{ right: u(8), bottom: u(6), width: u(28), height: u(28) }} aria-hidden>
          <Heart className="fill-current" style={{ width: u(16), height: u(16) }} />
        </span>
      ) : null}
    </div>
  );
}

function Slide({ slide, index, active }: { slide: HeroSlide; index: number; active: boolean }) {
  const Badge = slide.badge.icon;
  return (
    <div
      id={`hero-slide-${index + 1}`}
      role="group"
      aria-roledescription="slide"
      aria-label={`${index + 1} of ${HERO_SLIDES.length}: ${slide.name}`}
      // Hidden slides can't be read or focused.
      inert={!active}
      data-active={active}
      className={cn("absolute inset-0 transition-[opacity,translate] duration-500 ease-out motion-reduce:transition-none", active ? "opacity-100" : "translate-x-3 opacity-0")}
    >
      {/* The photo fades into the background on the left and underneath. */}
      <div style={{ ...at(...(slide.photo.box ?? [405, 292, 427, 600])), maskImage: `linear-gradient(90deg, transparent 0%, #000 ${slide.photo.fade ?? 36}%), linear-gradient(180deg, transparent 0%, #000 14%, #000 68%, transparent 100%)`, maskComposite: "intersect" }}>
        <Image src={`/images/landing/${slide.photo.name}.webp`} alt={slide.photo.alt} fill sizes="60vw" unoptimized preload={index === 0} draggable={false} className="object-cover object-top" />
      </div>
      <Card card={slide.cards[0]} x={424} y={748} turn={-5} z={2} eager={index === 0} />
      <Card card={slide.cards[1]} x={614} y={775} turn={7} z={1} eager={index === 0} />
      <div className={cn("z-3 flex items-center justify-center rounded-full shadow-lg", slide.badge.tone)} style={{ ...at(540, 692, 190, 80), borderWidth: u(2), borderStyle: "solid", rotate: "7deg", gap: u(12) }}>
        <Badge style={{ width: u(40), height: u(40) }} strokeWidth={1.7} aria-hidden />
        <p className="whitespace-nowrap font-bold" style={type(19, 23)}>
          <span className="block font-display font-extrabold" style={type(26, 30)}>
            {slide.badge.strong}
          </span>
          {slide.badge.small}
        </p>
      </div>
    </div>
  );
}

/**
 * The opening of the phone landing page. `children` (headline, message and
 * buttons) stay still while the pictures behind and beside them change.
 *
 * One number, `index`, drives the slides and the dots. While playing, the gold
 * bar's fill is the timer: the slide changes when the bar finishes, and pausing
 * the bar pauses the timer, so they can't drift apart.
 */
export function HeroCarousel({ children }: { children: ReactNode }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touching, setTouching] = useState(false);
  const reducedMotion = useBrowser(watchMotion, readMotion);
  const hidden = useBrowser(watchVisibility, readHidden);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  const autoplay = playing && !reducedMotion;
  const paused = hovered || focused || touching || hidden;
  const count = HERO_SLIDES.length;
  const wrap = (n: number) => (n + count) % count;

  /** Choosing a slide yourself stops the autoplay; the play button restarts it. */
  function choose(n: number) {
    setPlaying(false);
    setIndex(wrap(n));
  }

  function onPointerDown(e: PointerEvent) {
    // A new press forgets the last swipe, or the next tap would be ignored.
    swiped.current = false;
    if (!e.isPrimary || e.button !== 0 || (e.target as Element).closest("[data-carousel-controls]")) return;
    start.current = { x: e.clientX, y: e.clientY };
    setTouching(true);
  }

  function onPointerUp(e: PointerEvent) {
    const from = start.current;
    start.current = null;
    setTouching(false);
    if (!from) return;
    const dx = e.clientX - from.x;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(e.clientY - from.y)) return;
    swiped.current = true;
    choose(index + (dx < 0 ? 1 : -1));
  }

  function onKeyDown(e: KeyboardEvent) {
    const target = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: count - 1 }[e.key];
    if (target === undefined) return;
    e.preventDefault();
    choose(target);
    document.getElementById(`hero-dot-${wrap(target) + 1}`)?.focus();
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Ways to connect on SoftLifeMatch"
      // Up-and-down swipes still scroll the page; sideways ones belong to the carousel.
      className="relative touch-pan-y select-none overflow-hidden bg-[radial-gradient(80%_55%_at_75%_35%,#6a1227_0%,#470b17_50%,#3c0910_100%)] text-[#fff6ee]"
      style={{ height: u(962) }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        start.current = null;
        setTouching(false);
      }}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={() => {
        setHovered(false);
        setTouching(false);
        start.current = null;
      }}
      // Keyboard users get time to read; the play button itself doesn't count.
      onFocus={(e) => setFocused(e.target.matches(":focus-visible") && !e.target.hasAttribute("data-play-toggle"))}
      onBlur={() => setFocused(false)}
      // A swipe that began on a button must not also press it.
      onClickCapture={(e) => {
        // `detail` is 0 for a click made with the keyboard, which is never part of a swipe.
        if (!swiped.current || e.detail === 0) return;
        swiped.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {/* Announced only when the person is in control, not on every automatic change. */}
      <div aria-live={autoplay ? "off" : "polite"} aria-atomic="false">
        {HERO_SLIDES.map((slide, i) => (
          <Slide key={slide.name} slide={slide} index={i} active={i === index} />
        ))}
      </div>
      <Sparks style={at(718, 668, 34, 38)} className="text-[#fbc766]" />

      {children}

      <svg viewBox="0 0 777 70" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 -bottom-px w-full text-[#fdf1e7]" style={{ height: u(56) }} aria-hidden>
        <path d="M0 52C110 8 245 30 390 44c160 15 285 6 387-44v70H0z" fill="currentColor" />
      </svg>

      <div data-carousel-controls className="absolute inset-x-0 z-10 flex h-11 items-center justify-center" style={{ top: u(1038 - 212) }} onKeyDown={onKeyDown}>
        {HERO_SLIDES.map((slide, i) => {
          const active = i === index;
          return (
            <button
              key={slide.name}
              id={`hero-dot-${i + 1}`}
              type="button"
              aria-label={`Show slide ${i + 1}: ${slide.name}`}
              aria-current={active ? "true" : undefined}
              aria-controls={`hero-slide-${i + 1}`}
              // The visible mark is small; the area to tap is not.
              className="flex h-11 min-w-7 items-center justify-center rounded-full px-1"
              onClick={() => choose(i)}
            >
              <span className={cn("block h-2 overflow-hidden rounded-full transition-[width] duration-300 motion-reduce:transition-none", active ? "w-8 bg-white/30" : "w-2 bg-white/45")}>
                {active ? (
                  <span
                    // Re-keyed so each slide, and each press of play, starts a fresh bar.
                    key={`${index}-${autoplay}`}
                    data-testid="carousel-progress"
                    className="block h-full origin-left rounded-full bg-[#e8b866]"
                    style={autoplay ? { animation: `hero-progress ${SLIDE_MS}ms linear forwards`, animationPlayState: paused ? "paused" : "running" } : undefined}
                    onAnimationEnd={() => autoplay && setIndex(wrap(index + 1))}
                  />
                ) : null}
              </span>
            </button>
          );
        })}
        {reducedMotion ? null : (
          <button type="button" data-play-toggle className="ml-2 grid size-11 place-items-center rounded-full" aria-label={playing ? "Pause slideshow" : "Play slideshow"} onClick={() => setPlaying((p) => !p)}>
            <span className="grid size-7 place-items-center rounded-full border border-white/40 bg-white/10">
              {playing ? <Pause className="size-3.5 fill-current" /> : <Play className="size-3.5 fill-current" />}
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
